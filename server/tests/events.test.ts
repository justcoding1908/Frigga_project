import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Event } from '../src/models/Event';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

const validEvent = () => ({
  title: 'Open Mic Night',
  description: 'Bring your guitar',
  category: 'music',
  startsAt: inDays(3),
  endsAt: inDays(3.1),
  lat: 18.7546,
  lng: 73.4062,
  address: 'Town Hall',
  capacity: 30,
});

describe('events CRUD', () => {
  let organizer: TestAccount;
  let other: TestAccount;
  let user: TestAccount;

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    other = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user');
  });

  it('lets an organizer create an event, stored as a GeoJSON point', async () => {
    const res = await organizer.agent.post('/api/events').send(validEvent());
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({ title: 'Open Mic Night', lat: 18.7546, lng: 73.4062, seatsLeft: 30 });
    const stored = await Event.findById(res.body.event.id);
    expect(stored!.location.coordinates).toEqual([73.4062, 18.7546]);
  });

  it('forbids users and anonymous visitors from creating events', async () => {
    expect((await user.agent.post('/api/events').send(validEvent())).status).toBe(403);
    expect((await request(app).post('/api/events').send(validEvent())).status).toBe(401);
  });

  it('rejects bad input with 400', async () => {
    const bad = [
      { ...validEvent(), category: 'rave' },
      { ...validEvent(), capacity: 0 },
      { ...validEvent(), lat: 120 },
      { ...validEvent(), startsAt: inDays(-1) },
      { ...validEvent(), endsAt: inDays(2) },
      { ...validEvent(), seatsBooked: 5 }, // not client-settable
    ];
    for (const body of bad) {
      const res = await organizer.agent.post('/api/events').send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });

  it('gets an event by id, 404 for a missing one and 400 for a malformed id', async () => {
    const { body } = await organizer.agent.post('/api/events').send(validEvent());
    const res = await request(app).get(`/api/events/${body.event.id}`);
    expect(res.status).toBe(200);
    expect(res.body.event.organizer.name).toBe('organizer');
    expect((await request(app).get('/api/events/6566f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
    expect((await request(app).get('/api/events/not-an-id')).status).toBe(400);
  });

  it('only the owner can update or delete', async () => {
    const { body } = await organizer.agent.post('/api/events').send(validEvent());
    const id = body.event.id;

    expect((await other.agent.patch(`/api/events/${id}`).send({ title: 'Hijacked' })).status).toBe(403);
    expect((await other.agent.delete(`/api/events/${id}`)).status).toBe(403);
    expect((await user.agent.patch(`/api/events/${id}`).send({ title: 'Hijacked' })).status).toBe(403);

    const patched = await organizer.agent.patch(`/api/events/${id}`).send({ title: 'Open Mic Night II', lat: 18.8, lng: 73.5 });
    expect(patched.status).toBe(200);
    expect(patched.body.event).toMatchObject({ title: 'Open Mic Night II', lat: 18.8, lng: 73.5 });

    expect((await organizer.agent.delete(`/api/events/${id}`)).status).toBe(204);
    expect((await request(app).get(`/api/events/${id}`)).status).toBe(404);
  });

  it('will not delete an event that has started', async () => {
    const { body } = await organizer.agent.post('/api/events').send(validEvent());
    await Event.updateOne({ _id: body.event.id }, { startsAt: new Date(Date.now() - 60_000) });

    expect((await organizer.agent.delete(`/api/events/${body.event.id}`)).status).toBe(400);
    expect(await Event.exists({ _id: body.event.id })).toBeTruthy();
  });

  it('rejects an update that makes endsAt before startsAt', async () => {
    const { body } = await organizer.agent.post('/api/events').send(validEvent());
    const res = await organizer.agent.patch(`/api/events/${body.event.id}`).send({ endsAt: inDays(1) });
    expect(res.status).toBe(400);
  });

  it('does not allow capacity below seats already booked', async () => {
    const { body } = await organizer.agent.post('/api/events').send(validEvent());
    await Event.updateOne({ _id: body.event.id }, { seatsBooked: 12 });

    const tooLow = await organizer.agent.patch(`/api/events/${body.event.id}`).send({ capacity: 10 });
    expect(tooLow.status).toBe(409);
    expect(tooLow.body.error).toMatch(/12/);

    const ok = await organizer.agent.patch(`/api/events/${body.event.id}`).send({ capacity: 12 });
    expect(ok.status).toBe(200);
    expect(ok.body.event.seatsLeft).toBe(0);
  });

  it('GET /events/mine lists only the organizer’s events', async () => {
    await organizer.agent.post('/api/events').send(validEvent());
    await organizer.agent.post('/api/events').send({ ...validEvent(), title: 'Second' });
    await other.agent.post('/api/events').send({ ...validEvent(), title: 'Not mine' });

    const res = await organizer.agent.get('/api/events/mine');
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { title: string }) => e.title).sort()).toEqual(['Open Mic Night', 'Second']);
    expect((await user.agent.get('/api/events/mine')).status).toBe(403);
  });

  it('leaves ended events out of search by default', async () => {
    const hour = 3_600_000;
    // Created in the future, then moved: the API won't create an event in the past.
    const create = async (title: string, startsInHours: number, endsInHours: number) => {
      const { body } = await organizer.agent.post('/api/events').send({ ...validEvent(), title });
      const times = { startsAt: new Date(Date.now() + startsInHours * hour), endsAt: new Date(Date.now() + endsInHours * hour) };
      await Event.updateOne({ _id: body.event.id }, times);
    };
    await create('Ended', -3, -1);
    await create('In progress', -1, 1);
    await create('Upcoming', 24, 26);

    const res = await request(app).get('/api/events').query({ lat: 18.7546, lng: 73.4062 });
    // An event already under way is left out too: it can no longer be booked.
    expect(res.body.events.map((e: { title: string }) => e.title)).toEqual(['Upcoming']);
  });
});
