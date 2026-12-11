import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Booking } from '../src/models/Booking';
import { CATEGORIES, Event } from '../src/models/Event';
import { User } from '../src/models/User';
import { createEventBody, listEventsQuery } from '../src/schemas/event';

const inDays = (d: number) => new Date(Date.now() + d * 86_400_000);

describe('models', () => {
  it('includes dance and books categories', () => {
    expect(CATEGORIES).toContain('dance');
    expect(CATEGORIES).toContain('books');
  });

  it('builds a 2dsphere index on Event.location', async () => {
    const indexes = await Event.collection.indexes();
    expect(indexes.some((i) => i.key.location === '2dsphere')).toBe(true);
  });

  it('never serialises passwordHash', async () => {
    const user = await User.create({ name: 'A', email: 'a@x.io', passwordHash: 'h', role: 'user' });
    expect(JSON.stringify(user)).not.toContain('passwordHash');
  });

  it('rejects an event that ends before it starts', async () => {
    await expect(
      Event.create({
        title: 'Bad',
        category: 'music',
        startsAt: inDays(2),
        endsAt: inDays(1),
        location: { type: 'Point', coordinates: [73.4, 18.75] },
        capacity: 10,
        organizer: new Types.ObjectId(),
      }),
    ).rejects.toThrow(/endsAt/);
  });

  it('allows only one active booking per user per event, but rebooking after cancel', async () => {
    const event = new Types.ObjectId();
    const user = new Types.ObjectId();
    const first = await Booking.create({ event, user });
    await expect(Booking.create({ event, user })).rejects.toMatchObject({ code: 11000 });
    first.status = 'cancelled';
    await first.save();
    await expect(Booking.create({ event, user })).resolves.toBeTruthy();
  });
});

describe('event schemas', () => {
  it('defaults radiusKm, page and limit', () => {
    const q = listEventsQuery.parse({ lat: '18.75', lng: '73.4' });
    expect(q).toMatchObject({ lat: 18.75, lng: 73.4, radiusKm: 10, page: 1, limit: 20 });
  });

  it('rejects radiusKm above 100 and limit above 50', () => {
    expect(listEventsQuery.safeParse({ lat: 1, lng: 1, radiusKm: 101 }).success).toBe(false);
    expect(listEventsQuery.safeParse({ lat: 1, lng: 1, limit: 51 }).success).toBe(false);
  });

  it('requires a future start and end after start', () => {
    const base = { title: 'Gig', category: 'music', lat: 1, lng: 1, capacity: 5 };
    expect(createEventBody.safeParse({ ...base, startsAt: inDays(-1), endsAt: inDays(1) }).success).toBe(false);
    expect(createEventBody.safeParse({ ...base, startsAt: inDays(2), endsAt: inDays(1) }).success).toBe(false);
    expect(createEventBody.safeParse({ ...base, startsAt: inDays(1), endsAt: inDays(2) }).success).toBe(true);
  });
});
