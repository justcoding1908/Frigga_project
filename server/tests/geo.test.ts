import { Types } from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Event } from '../src/models/Event';
import { kmNorth } from './helpers';

const app = createApp();
const CENTER = { lat: 18.7546, lng: 73.4062 };
const day = 86_400_000;

async function seedEvent(title: string, kmAway: number, opts: { category?: string; startsInDays?: number } = {}) {
  const startsAt = new Date(Date.now() + (opts.startsInDays ?? 2) * day);
  return Event.create({
    title,
    category: opts.category ?? 'music',
    startsAt,
    endsAt: new Date(startsAt.getTime() + 2 * 3600_000),
    location: { type: 'Point', coordinates: [CENTER.lng, kmNorth(CENTER.lat, kmAway)] },
    capacity: 10,
    organizer: new Types.ObjectId(),
  });
}

const titles = (res: request.Response) => res.body.events.map((e: { title: string }) => e.title);
const search = (query: Record<string, string | number>) =>
  request(app).get('/api/events').query({ lat: CENTER.lat, lng: CENTER.lng, ...query });

describe('GET /events radius search', () => {
  beforeEach(async () => {
    await seedEvent('far', 12);
    await seedEvent('near', 1);
    await seedEvent('mid', 5, { category: 'dance' });
  });

  it('requires lat and lng', async () => {
    expect((await request(app).get('/api/events')).status).toBe(400);
  });

  it('includes events inside the radius and excludes those outside', async () => {
    const res = await search({ radiusKm: 6 });
    expect(res.status).toBe(200);
    expect(titles(res).sort()).toEqual(['mid', 'near']);
  });

  it('defaults to a 10 km radius', async () => {
    expect(titles(await search({})).sort()).toEqual(['mid', 'near']);
  });

  it('returns results nearest first with a distance', async () => {
    const res = await search({ radiusKm: 20 });
    expect(titles(res)).toEqual(['near', 'mid', 'far']);
    expect(res.body.events[0].distanceKm).toBeCloseTo(1, 0);
    expect(res.body.events[2].distanceKm).toBeCloseTo(12, 0);
  });

  it('filters by category', async () => {
    expect(titles(await search({ radiusKm: 20, category: 'dance' }))).toEqual(['mid']);
    expect((await search({ category: 'rave' })).status).toBe(400);
  });

  it('filters by date range', async () => {
    await seedEvent('next-week', 2, { startsInDays: 7 });
    const from = new Date(Date.now() + 5 * day).toISOString();
    const to = new Date(Date.now() + 8 * day).toISOString();
    expect(titles(await search({ radiusKm: 20, from, to }))).toEqual(['next-week']);
    expect(titles(await search({ radiusKm: 20, to: new Date(Date.now() + 3 * day).toISOString() }))).toEqual([
      'near',
      'mid',
      'far',
    ]);
  });

  it('hides past events unless from is given', async () => {
    await seedEvent('yesterday', 0.5, { startsInDays: -1 });
    expect(titles(await search({ radiusKm: 20 }))).not.toContain('yesterday');

    const from = new Date(Date.now() - 3 * day).toISOString();
    expect(titles(await search({ radiusKm: 20, from }))).toContain('yesterday');
  });

  it('paginates', async () => {
    const page1 = await search({ radiusKm: 20, limit: 2 });
    expect(titles(page1)).toEqual(['near', 'mid']);
    expect(page1.body.hasMore).toBe(true);
    const page2 = await search({ radiusKm: 20, limit: 2, page: 2 });
    expect(titles(page2)).toEqual(['far']);
    expect(page2.body.hasMore).toBe(false);
  });

  it('includes seatsLeft', async () => {
    const res = await search({});
    expect(res.body.events[0].seatsLeft).toBe(10);
  });
});
