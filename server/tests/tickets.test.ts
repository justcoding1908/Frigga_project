import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Event } from '../src/models/Event';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

describe('QR tickets and check-in', () => {
  let organizer: TestAccount;
  let user: TestAccount;
  let eventId: string;

  async function createEvent(owner: TestAccount) {
    const res = await owner.agent.post('/api/events').send({
      title: 'Book Club', category: 'books', startsAt: inDays(2), endsAt: inDays(2.1), lat: 18.75, lng: 73.4, capacity: 10,
    });
    return res.body.event.id as string;
  }
  const book = (who: TestAccount, id = eventId) => who.agent.post(`/api/events/${id}/bookings`);
  const ticket = async (who: TestAccount, id = eventId) =>
    (await who.agent.get(`/api/events/${id}/ticket`)).body.ticket.code as string;
  const scan = (code: string, who = organizer, id = eventId) => who.agent.post(`/api/events/${id}/checkin`).send({ code });

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user', 'Ravi');
    eventId = await createEvent(organizer);
    await book(user);
  });

  it('lets a ticket in once and counts arrivals', async () => {
    await book(await registerAs(app, 'user'));
    const code = await ticket(user);

    const first = await scan(code);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ name: 'Ravi', arrived: 1, total: 2 });

    const again = await scan(code);
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('Ravi is already checked in');
    expect((await organizer.agent.get(`/api/events/${eventId}/checkin`)).body).toMatchObject({ arrived: 1, total: 2 });
    expect((await user.agent.get(`/api/events/${eventId}/ticket`)).body.ticket.checkedInAt).toBeTruthy();
  });

  it('admits one of two scans made at the same moment', async () => {
    const code = await ticket(user);
    const statuses = (await Promise.all([scan(code), scan(code), scan(code)])).map((r) => r.status);
    expect(statuses.sort()).toEqual([200, 409, 409]);
  });

  it('rejects forged and altered codes', async () => {
    const [bookingId, signature] = (await ticket(user)).split('.') as [string, string];
    const altered = `${bookingId}.${signature.startsWith('A') ? 'B' : 'A'}${signature.slice(1)}`;
    for (const code of ['hello', bookingId, altered, `${'0'.repeat(24)}.${signature}`]) {
      const res = await scan(code);
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('This is not a valid ticket');
    }
  });

  it('rejects a cancelled booking and a ticket for another event', async () => {
    const code = await ticket(user);
    const other = await createEvent(organizer);
    const wrong = await scan(code, organizer, other);
    expect(wrong.body.error).toBe('This ticket is for a different event');

    await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    const res = await scan(code);
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('This booking is not active');
  });

  it('stops a checked-in attendee from cancelling', async () => {
    await scan(await ticket(user));
    const res = await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already checked in/);
    expect((await Event.findById(eventId))!.seatsBooked).toBe(1);
  });

  it('closes check-in once the event has ended', async () => {
    const code = await ticket(user);
    await Event.updateOne({ _id: eventId }, { startsAt: inDays(-2), endsAt: inDays(-1) });
    expect((await scan(code)).body.error).toBe('This event has ended');
  });

  it('keeps tickets and check-in to the right people', async () => {
    const code = await ticket(user);
    const stranger = await registerAs(app, 'organizer');
    expect((await scan(code, stranger)).status).toBe(403);
    expect((await stranger.agent.get(`/api/events/${eventId}/checkin`)).status).toBe(403);
    expect((await scan(code, user)).status).toBe(403);
    expect((await stranger.agent.get(`/api/events/${eventId}/ticket`)).status).toBe(404);
    expect((await request(app).get(`/api/events/${eventId}/ticket`)).status).toBe(401);
  });
});
