import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { CATEGORIES } from '../src/models/Event';
import { SEED_ACCOUNTS, SEED_CENTER, SEED_PASSWORD, SEED_RADIUS_KM, buildSeedEvents, seedDatabase } from '../src/scripts/seedData';
import { haversineKm } from '../src/utils/geo';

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

  it('covers every category at least twice and has a few nearly-full events', () => {
    for (const c of CATEGORIES) expect(events.filter((e) => e.category === c).length).toBeGreaterThanOrEqual(2);
    const nearlyFull = events.filter((e) => e.capacity - e.seatsBooked <= 2);
    expect(nearlyFull).toHaveLength(4);
    for (const e of nearlyFull) expect(e.capacity - e.seatsBooked).toBeGreaterThanOrEqual(1);
  });

  it('is deterministic', () => {
    expect(buildSeedEvents(now)).toEqual(events);
  });

  it('seeds a database that the API can search and log in to', async () => {
    const { users, events: stored } = await seedDatabase();
    expect(users).toHaveLength(3);
    expect(users.filter((u) => u.role === 'organizer')).toHaveLength(2);
    expect(stored).toHaveLength(25);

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
