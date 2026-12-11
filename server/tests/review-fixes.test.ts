import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Booking } from '../src/models/Booking';
import { Event } from '../src/models/Event';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

async function createEvent(organizer: TestAccount, capacity: number) {
  const res = await organizer.agent.post('/api/events').send({
    title: 'Salsa Social',
    category: 'dance',
    startsAt: inDays(2),
    endsAt: inDays(2.1),
    lat: 18.75,
    lng: 73.4,
    capacity,
  });
  return res.body.event.id as string;
}

async function seatsMatchBookings(eventId: string) {
  const event = await Event.findById(eventId);
  const active = await Booking.countDocuments({ event: eventId, status: 'active' });
  return { seatsBooked: event!.seatsBooked, active, capacity: event!.capacity };
}

describe('review fixes', () => {
  it('parallel book + cancel by one user, racing other bookers, never overbooks or drifts', async () => {
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 2);
    const racer = await registerAs(app, 'user');
    const others = await Promise.all(Array.from({ length: 4 }, () => registerAs(app, 'user')));

    for (let round = 0; round < 5; round++) {
      await Promise.all([
        racer.agent.post(`/api/events/${eventId}/bookings`),
        racer.agent.delete(`/api/events/${eventId}/bookings/me`),
        ...others.map((o) => o.agent.post(`/api/events/${eventId}/bookings`)),
      ]);
      const state = await seatsMatchBookings(eventId);
      expect(state.seatsBooked).toBe(state.active);
      expect(state.active).toBeLessThanOrEqual(state.capacity);
      // Reset for the next round.
      await Promise.all(others.map((o) => o.agent.delete(`/api/events/${eventId}/bookings/me`)));
      await racer.agent.delete(`/api/events/${eventId}/bookings/me`);
    }
  });

  it('returns 404, not "No seats left", when the event is gone', async () => {
    const user = await registerAs(app, 'user');
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 1);
    await organizer.agent.delete(`/api/events/${eventId}`);
    expect((await user.agent.post(`/api/events/${eventId}/bookings`)).status).toBe(404);
  });

  it('refuses to edit an event that has started', async () => {
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 5);
    await Event.updateOne({ _id: eventId }, { startsAt: inDays(-0.1), endsAt: inDays(0.1) });
    const res = await organizer.agent.patch(`/api/events/${eventId}`).send({ capacity: 50 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/started/);
  });

  it('rejects an empty PATCH body', async () => {
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 5);
    expect((await organizer.agent.patch(`/api/events/${eventId}`).send({})).status).toBe(400);
  });

  it('returns 413 for an oversized body instead of 500', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@b.io', password: 'x'.repeat(200_000) }));
    expect(res.status).toBe(413);
  });

  it('rejects state-changing requests from a foreign Origin', async () => {
    const user = await registerAs(app, 'user');
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 5);
    const foreign = await user.agent.post(`/api/events/${eventId}/bookings`).set('Origin', 'https://evil.example');
    expect(foreign.status).toBe(403);
    const ours = await user.agent.post(`/api/events/${eventId}/bookings`).set('Origin', 'http://localhost:5173');
    expect(ours.status).toBe(201);
  });

  it('rejects an empty lat instead of searching from 0,0', async () => {
    const res = await request(app).get('/api/events').query({ lat: '', lng: '73.4' });
    expect(res.status).toBe(400);
  });

  it('rejects passwords longer than bcrypt’s 72-byte limit', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Long', email: 'long@x.io', password: 'p'.repeat(73) });
    expect(res.status).toBe(400);
  });
});
