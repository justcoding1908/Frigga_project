import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Booking } from '../src/models/Booking';
import { CATEGORIES, Event } from '../src/models/Event';
import {
  MAX_SEED_BOOKINGS,
  SEED_ACCOUNTS,
  SEED_ATTENDEES,
  SEED_CENTER,
  SEED_PASSWORD,
  SEED_RADIUS_KM,
  SEED_VENUES,
  addCityEvents,
  buildSeedEvents,
  seedDatabase,
} from '../src/scripts/seedData';
import { CITY_VENUES, SEED_CITIES } from '../src/scripts/seedCities';
import { haversineKm } from '../src/utils/geo';
import { detectImageType } from '../src/utils/imageType';

const app = createApp();

describe('seed data', () => {
  const now = new Date();
  const events = buildSeedEvents(now);

  it('has about 25 upcoming events within 15 km of the sample town', () => {
    expect(events).toHaveLength(25);
    for (const e of events) {
      expect(e.startsAt.getTime()).toBeGreaterThan(now.getTime());
      expect(e.endsAt.getTime()).toBeGreaterThan(e.startsAt.getTime());
      expect(haversineKm([SEED_CENTER.lng, SEED_CENTER.lat], [e.lng, e.lat])).toBeLessThanOrEqual(SEED_RADIUS_KM);
    }
  });

  it('covers every category at least twice and has a few nearly-full events and a full one', () => {
    for (const c of CATEGORIES) expect(events.filter((e) => e.category === c).length).toBeGreaterThanOrEqual(2);
    const left = events.map((e) => e.capacity - e.attendees.length);
    expect(left.filter((n) => n === 0)).toHaveLength(1);
    expect(left.filter((n) => n > 0 && n <= 2)).toEqual([1, 2, 1, 2]);
    expect(left.every((n) => n >= 0)).toBe(true);
  });

  it('books a believable number of different people on each event', () => {
    expect(SEED_ATTENDEES).toHaveLength(30);
    for (const e of events) {
      expect(new Set(e.attendees).size).toBe(e.attendees.length);
      expect(e.attendees.length).toBeLessThanOrEqual(MAX_SEED_BOOKINGS + 1); // +1 for the demo user
      // The demo user is only on free events, where there is no payment to be missing.
      if (e.attendees.includes(SEED_ACCOUNTS[2].email)) expect(e.price).toBe(0);
    }
  });

  it('counts seats from real bookings, so attendee lists match', async () => {
    const { events: stored } = await seedDatabase(now);
    for (const event of stored) {
      expect(await Booking.countDocuments({ event: event._id, status: 'active' })).toBe(event.seatsBooked);
    }
    expect(stored.some((e) => e.seatsBooked > 0)).toBe(true);
  });

  it('has written descriptions and a mix of free and paid events', () => {
    for (const e of events) {
      expect(e.description.match(/[.!?](\s|$)/g)!.length).toBeGreaterThanOrEqual(2);
      expect(e.description).not.toMatch(/seed script/i);
    }
    expect(new Set(events.map((e) => e.description)).size).toBe(events.length);
    expect(events.filter((e) => e.price === 0).length).toBeGreaterThanOrEqual(6);
    expect(new Set(events.filter((e) => e.price > 0).map((e) => e.price)).size).toBeGreaterThanOrEqual(5);
  });

  it('spreads events over the next three weeks', () => {
    const days = events.map((e) => {
      const today = new Date(now).setHours(0, 0, 0, 0);
      return Math.round((new Date(e.startsAt).setHours(0, 0, 0, 0) - today) / 86_400_000);
    });
    expect(Math.min(...days)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...days)).toBeLessThanOrEqual(21);
    expect(new Set(days).size).toBeGreaterThanOrEqual(18);
    for (const day of days) expect(days.filter((d) => d === day).length).toBeLessThanOrEqual(2);
  });

  it('puts each pin where its address says', () => {
    const venues = Object.values(SEED_VENUES);
    for (const e of events) {
      expect(venues).toContainEqual({ address: e.address, lat: e.lat, lng: e.lng });
    }
  });

  it('gives every event photos the API can serve', async () => {
    const { events: stored } = await seedDatabase(now);
    expect(stored.every((e) => e.photoIds.length === 3)).toBe(true);

    const [event] = stored;
    const res = await request(app).get(`/api/events/${event!.id}/photos/${String(event!.photoIds[0])}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/jpeg');
    expect(detectImageType(res.body as Buffer)).toBe('image/jpeg');
  });

  it('is deterministic', () => {
    expect(buildSeedEvents(now)).toEqual(events);
  });

  it.each(SEED_CITIES)('has upcoming events around $name in every category', async (city) => {
    await seedDatabase();
    const res = await request(app).get('/api/events').query({ lat: city.lat, lng: city.lng, radiusKm: 15, limit: 50 });
    expect(res.body.events).toHaveLength(10);
    expect(new Set(res.body.events.map((e: { category: string }) => e.category)).size).toBe(CATEGORIES.length);
  });

  it('adds the city events to existing data without removing or repeating anything', async () => {
    await seedDatabase();
    const own = await Event.findOne({ address: SEED_VENUES.bhawartal.address });
    await Event.deleteMany({ address: { $in: Object.values(CITY_VENUES).map((v) => v.address) } });
    await Event.updateOne({ _id: own!._id }, { title: 'Morning Run' });

    const first = await addCityEvents();
    expect(first.events).toHaveLength(20);
    for (const event of first.events) {
      expect(await Booking.countDocuments({ event: event._id })).toBe(event.seatsBooked);
    }
    expect((await addCityEvents()).events).toHaveLength(0);
    expect(await Event.countDocuments()).toBe(45);
    expect((await Event.findById(own!._id))!.title).toBe('Morning Run');
  });

  it('will not add city events without the demo accounts', async () => {
    await expect(addCityEvents()).rejects.toThrow(/demo accounts are missing/);
  });

  it('seeds a database that the API can search and log in to', async () => {
    const { users, events: stored } = await seedDatabase();
    expect(users).toHaveLength(3 + SEED_ATTENDEES.length);
    expect(users.filter((u) => u.role === 'organizer')).toHaveLength(2);
    expect(stored).toHaveLength(45);

    const res = await request(app)
      .get('/api/events')
      .query({ lat: SEED_CENTER.lat, lng: SEED_CENTER.lng, radiusKm: SEED_RADIUS_KM, limit: 50 });
    expect(res.body.events).toHaveLength(25);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: SEED_ACCOUNTS[2].email, password: SEED_PASSWORD });
    expect(login.status).toBe(200);

    // Running it again replaces rather than duplicates.
    await seedDatabase();
    const again = await request(app)
      .get('/api/events')
      .query({ lat: SEED_CENTER.lat, lng: SEED_CENTER.lng, radiusKm: SEED_RADIUS_KM, limit: 50 });
    expect(again.body.events).toHaveLength(25);
  });
});
