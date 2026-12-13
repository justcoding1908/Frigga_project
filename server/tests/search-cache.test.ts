import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { Event } from '../src/models/Event';
import { cachedSearch, invalidateSearchCache, SEARCH_CACHE_TTL_MS } from '../src/services/searchCache';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe('search cache', () => {
  let organizer: TestAccount;
  let user: TestAccount;

  const newEvent = (title = 'Book Club') => ({
    title, category: 'books', startsAt: inDays(2), endsAt: inDays(2.1), lat: 18.75, lng: 73.4, capacity: 5,
  });
  const create = async (title?: string) => (await organizer.agent.post('/api/events').send(newEvent(title))).body.event.id as string;
  const search = (query: Record<string, unknown> = {}) =>
    request(app).get('/api/events').query({ lat: 18.75, lng: 73.4, ...query });

  /** Fills the cache, makes a change, and returns the search that follows it. */
  async function after(change: () => Promise<unknown>) {
    await search();
    expect((await search()).headers['x-cache']).toBe('HIT');
    await change();
    const res = await search();
    expect(res.headers['x-cache']).toBe('MISS');
    return res.body.events;
  }

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user');
  });
  afterEach(() => vi.useRealTimers());

  it('misses once, then hits, with the same answer', async () => {
    await create();
    const first = await search();
    const second = await search();
    expect(first.headers['x-cache']).toBe('MISS');
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body).toEqual(first.body);
  });

  it('treats positions that round to the same three decimals as one search', async () => {
    await search({ lat: 18.75012, lng: 73.40031 });
    expect((await search({ lat: 18.74996, lng: 73.39968 })).headers['x-cache']).toBe('HIT');
    expect((await search({ lat: 18.751 })).headers['x-cache']).toBe('MISS');
  });

  it('keeps different filters and pages apart', async () => {
    await search();
    for (const query of [{ radiusKm: 20 }, { category: 'music' }, { to: inDays(3) }, { from: inDays(1) }, { page: 2 }, { limit: 5 }]) {
      expect((await search(query)).headers['x-cache'], JSON.stringify(query)).toBe('MISS');
    }
  });

  it('is cleared when an event is created, edited or deleted', async () => {
    let id = '';
    expect(await after(async () => (id = await create()))).toHaveLength(1);
    expect((await after(() => organizer.agent.patch(`/api/events/${id}`).send({ title: 'Renamed' })))[0].title).toBe('Renamed');
    expect(await after(() => organizer.agent.delete(`/api/events/${id}`))).toHaveLength(0);
  });

  it('is cleared by a booking and a cancellation', async () => {
    const id = await create();
    expect((await after(() => user.agent.post(`/api/events/${id}/bookings`)))[0].seatsLeft).toBe(4);
    expect((await after(() => user.agent.delete(`/api/events/${id}/bookings/me`)))[0].seatsLeft).toBe(5);
  });

  it('is cleared when a photo is added or removed', async () => {
    const id = await create();
    const added = await after(() => organizer.agent.post(`/api/events/${id}/photos`).attach('photo', PNG, 'a.png'));
    expect(added[0].photoIds).toHaveLength(1);
    const removed = await after(() => organizer.agent.delete(`/api/events/${id}/photos/${added[0].photoIds[0]}`));
    expect(removed[0].photoIds).toHaveLength(0);
  });

  it('expires after 30 seconds', async () => {
    const id = await create();
    await search();
    // Changed behind the API's back, as another process would.
    await Event.updateOne({ _id: id }, { title: 'Elsewhere' });
    vi.useFakeTimers({ toFake: ['Date'] });
    expect((await search()).body.events[0].title).toBe('Book Club');
    vi.setSystemTime(Date.now() + SEARCH_CACHE_TTL_MS + 1);
    expect((await search()).body.events[0].title).toBe('Elsewhere');
  });

  it('does not keep an answer that went out of date while it was being read', async () => {
    const query = { lat: 1, lng: 2, radiusKm: 10, page: 1, limit: 20 };
    const stale = await cachedSearch(query, async () => {
      invalidateSearchCache();
      return 'old';
    });
    expect(stale.body).toBe('old');
    expect(await cachedSearch(query, async () => 'new')).toEqual({ body: 'new', hit: false });
  });
});
