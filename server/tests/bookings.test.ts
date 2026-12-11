import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Booking } from '../src/models/Booking';
import { Event } from '../src/models/Event';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

async function createEvent(organizer: TestAccount, capacity: number) {
  const res = await organizer.agent.post('/api/events').send({
    title: 'Book Club',
    category: 'books',
    startsAt: inDays(2),
    endsAt: inDays(2.1),
    lat: 18.75,
    lng: 73.4,
    capacity,
  });
  return res.body.event.id as string;
}

const seatsBooked = async (id: string) => (await Event.findById(id))!.seatsBooked;
const activeBookings = (id: string) => Booking.countDocuments({ event: id, status: 'active' });

describe('bookings', () => {
  let organizer: TestAccount;
  let user: TestAccount;
  let eventId: string;

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user', 'Ravi');
    eventId = await createEvent(organizer, 2);
  });

  it('books a seat and cancels it', async () => {
    const booked = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(booked.status).toBe(201);
    expect(booked.body.seatsLeft).toBe(1);
    expect(booked.body.booking.status).toBe('active');
    expect(await seatsBooked(eventId)).toBe(1);

    const cancelled = await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.seatsLeft).toBe(2);
    expect(await seatsBooked(eventId)).toBe(0);
  });

  it('requires login', async () => {
    expect((await request(app).post(`/api/events/${eventId}/bookings`)).status).toBe(401);
  });

  it('returns 409 "Already booked" on a second booking', async () => {
    await user.agent.post(`/api/events/${eventId}/bookings`);
    const again = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(again.status).toBe(409);
    expect(again.body.error).toBe('Already booked');
    expect(await seatsBooked(eventId)).toBe(1);
  });

  it('returns 409 "No seats left" when the event is full', async () => {
    const a = await registerAs(app, 'user');
    const b = await registerAs(app, 'user');
    expect((await a.agent.post(`/api/events/${eventId}/bookings`)).status).toBe(201);
    expect((await b.agent.post(`/api/events/${eventId}/bookings`)).status).toBe(201);

    const full = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(full.status).toBe(409);
    expect(full.body.error).toBe('No seats left');
    expect(await activeBookings(eventId)).toBe(2);
  });

  it('lets a user book again after cancelling', async () => {
    await user.agent.post(`/api/events/${eventId}/bookings`);
    await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    const rebook = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(rebook.status).toBe(201);
    expect(await seatsBooked(eventId)).toBe(1);
    expect(await activeBookings(eventId)).toBe(1);
  });

  it('a double cancel frees only one seat', async () => {
    const other = await registerAs(app, 'user');
    await other.agent.post(`/api/events/${eventId}/bookings`);
    await user.agent.post(`/api/events/${eventId}/bookings`);

    const [first, second] = await Promise.all([
      user.agent.delete(`/api/events/${eventId}/bookings/me`),
      user.agent.delete(`/api/events/${eventId}/bookings/me`),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 404]);
    expect(await seatsBooked(eventId)).toBe(1);
  });

  it('returns 404 when cancelling without a booking, or for a missing event', async () => {
    expect((await user.agent.delete(`/api/events/${eventId}/bookings/me`)).status).toBe(404);
    expect((await user.agent.post('/api/events/6566f0f0f0f0f0f0f0f0f0f0/bookings')).status).toBe(404);
  });

  it('rejects booking your own event or one that has started', async () => {
    expect((await organizer.agent.post(`/api/events/${eventId}/bookings`)).status).toBe(400);
    await Event.updateOne({ _id: eventId }, { startsAt: inDays(-0.1), endsAt: inDays(0.1) });
    const started = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(started.status).toBe(400);
    expect(started.body.error).toMatch(/started/);
  });

  it('GET /bookings/me lists my active bookings with event details', async () => {
    const second = await createEvent(organizer, 5);
    await user.agent.post(`/api/events/${eventId}/bookings`);
    await user.agent.post(`/api/events/${second}/bookings`);
    await user.agent.delete(`/api/events/${eventId}/bookings/me`);

    const res = await user.agent.get('/api/bookings/me');
    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].event).toMatchObject({ id: second, title: 'Book Club', seatsLeft: 4 });
  });

  it('GET /events/:id/bookings shows attendees to the owner only', async () => {
    await user.agent.post(`/api/events/${eventId}/bookings`);
    const res = await organizer.agent.get(`/api/events/${eventId}/bookings`);
    expect(res.status).toBe(200);
    expect(res.body.bookings).toHaveLength(1);
    expect(res.body.bookings[0].user).toMatchObject({ name: 'Ravi', email: user.email });

    const otherOrganizer = await registerAs(app, 'organizer');
    expect((await otherOrganizer.agent.get(`/api/events/${eventId}/bookings`)).status).toBe(403);
    expect((await user.agent.get(`/api/events/${eventId}/bookings`)).status).toBe(403);
  });

  it('deleting an event removes its bookings', async () => {
    await user.agent.post(`/api/events/${eventId}/bookings`);
    await organizer.agent.delete(`/api/events/${eventId}`);
    expect(await Booking.countDocuments({ event: eventId })).toBe(0);
  });
});

describe('bookings under concurrency', () => {
  it('20 parallel bookings for 5 seats produce exactly 5 bookings', async () => {
    const organizer = await registerAs(app, 'organizer');
    const eventId = await createEvent(organizer, 5);
    const users = await Promise.all(Array.from({ length: 20 }, () => registerAs(app, 'user')));

    const results = await Promise.all(users.map((u) => u.agent.post(`/api/events/${eventId}/bookings`)));
    const statuses = results.map((r) => r.status);

    expect(statuses.filter((s) => s === 201)).toHaveLength(5);
    expect(statuses.filter((s) => s === 409)).toHaveLength(15);
    expect(results.filter((r) => r.status === 409).every((r) => r.body.error === 'No seats left')).toBe(true);
    expect(await seatsBooked(eventId)).toBe(5);
    expect(await activeBookings(eventId)).toBe(5);
  });

  it('10 parallel bookings by the same user produce exactly 1 booking', async () => {
    const organizer = await registerAs(app, 'organizer');
    const user = await registerAs(app, 'user');
    const eventId = await createEvent(organizer, 50);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => user.agent.post(`/api/events/${eventId}/bookings`)),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(await seatsBooked(eventId)).toBe(1);
    expect(await activeBookings(eventId)).toBe(1);
  });
});
