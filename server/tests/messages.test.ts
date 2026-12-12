import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Message } from '../src/models/Message';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

describe('event messages', () => {
  let organizer: TestAccount;
  let user: TestAccount;
  let other: TestAccount;
  let eventId: string;
  let url: string;

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer', 'Maya');
    user = await registerAs(app, 'user', 'Priya');
    other = await registerAs(app, 'user', 'Ravi');
    const res = await organizer.agent.post('/api/events').send({
      title: 'Open Mic Night',
      category: 'music',
      startsAt: inDays(3),
      endsAt: inDays(3.1),
      lat: 23.1815,
      lng: 79.9864,
      capacity: 30,
    });
    eventId = res.body.event.id;
    url = `/api/events/${eventId}/messages`;
  });

  const post = (who: TestAccount, text: string) => who.agent.post(url).send({ text });

  it('lets anyone read, oldest first, marking the organizer and hiding emails', async () => {
    expect((await post(user, '  Is parking available?  ')).status).toBe(201);
    expect((await post(organizer, 'Yes, behind the hall.')).status).toBe(201);

    const res = await request(app).get(url);
    expect(res.status).toBe(200);
    expect(res.body.messages).toMatchObject([
      { text: 'Is parking available?', author: { name: 'Priya' }, fromOrganizer: false },
      { text: 'Yes, behind the hall.', author: { name: 'Maya' }, fromOrganizer: true },
    ]);
    expect(JSON.stringify(res.body)).not.toContain('@test.io');
  });

  it('requires a login to post and rejects empty, long or unexpected input', async () => {
    expect((await request(app).post(url).send({ text: 'hi' })).status).toBe(401);
    expect((await post(user, '   ')).status).toBe(400);
    expect((await post(user, 'x'.repeat(501))).status).toBe(400);
    expect((await user.agent.post(url).send({ text: 'hi', author: organizer.id })).status).toBe(400);
    expect((await user.agent.post('/api/events/000000000000000000000000/messages').send({ text: 'hi' })).status).toBe(404);
    expect(await Message.countDocuments()).toBe(0);
  });

  it('lets the author or the event organizer delete, and nobody else', async () => {
    const first = (await post(user, 'one')).body.message.id as string;
    const second = (await post(user, 'two')).body.message.id as string;

    expect((await request(app).delete(`${url}/${first}`)).status).toBe(401);
    expect((await other.agent.delete(`${url}/${first}`)).status).toBe(403);
    expect((await user.agent.delete(`${url}/${first}`)).status).toBe(204);
    expect((await organizer.agent.delete(`${url}/${second}`)).status).toBe(204);
    expect((await organizer.agent.delete(`${url}/${second}`)).status).toBe(404);
  });

  it('returns only the latest 100', async () => {
    const start = Date.now() - 200_000;
    await Message.insertMany(
      Array.from({ length: 105 }, (_, i) => ({
        event: eventId,
        author: user.id,
        text: `message ${i}`,
        createdAt: new Date(start + i * 1000),
      })),
    );
    const { messages } = (await request(app).get(url)).body;
    expect(messages).toHaveLength(100);
    expect(messages[0].text).toBe('message 5');
    expect(messages[99].text).toBe('message 104');
  });

  it('limits each account to 10 posts a minute', async () => {
    for (let i = 0; i < 10; i += 1) expect((await post(user, `n${i}`)).status).toBe(201);
    expect((await post(user, 'one too many')).status).toBe(429);
    expect((await post(other, 'someone else')).status).toBe(201);
  });

  it('deletes messages with their event', async () => {
    await post(user, 'hello');
    expect((await organizer.agent.delete(`/api/events/${eventId}`)).status).toBe(204);
    expect(await Message.countDocuments()).toBe(0);
  });
});
