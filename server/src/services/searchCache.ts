import type { ListEventsQuery } from '../schemas/event';

/**
 * A small in-memory cache for GET /events. Anything that changes what a search would return clears
 * the whole thing: working out which searches an event appears in would cost more than it saves.
 *
 * It lives in one process. With several servers each would have its own, and a change made on one
 * would not clear the others until the entries expired; a shared cache such as Redis would fix that.
 */
export const SEARCH_CACHE_TTL_MS = 30_000;
const MAX_ENTRIES = 500;

const entries = new Map<string, { expires: number; body: unknown }>();
// Counts invalidations, so a search that was already running can't store an outdated answer.
let generation = 0;

/** Three decimals is about 100 m, so people standing near each other share an entry. */
const round = (n: number) => Math.round(n * 1000) / 1000;

export function normalizeSearch(q: ListEventsQuery): ListEventsQuery {
  return { ...q, lat: round(q.lat), lng: round(q.lng) };
}

const keyFor = (q: ListEventsQuery) =>
  JSON.stringify([q.lat, q.lng, q.radiusKm, q.category ?? null, q.from?.getTime() ?? null, q.to?.getTime() ?? null, q.page, q.limit]);

/** The cached answer for a normalised query, or the result of `load`. */
export async function cachedSearch<T>(q: ListEventsQuery, load: () => Promise<T>): Promise<{ body: T; hit: boolean }> {
  const key = keyFor(q);
  const found = entries.get(key);
  if (found && found.expires > Date.now()) return { body: found.body as T, hit: true };

  const startedAt = generation;
  const body = await load();
  if (startedAt === generation) {
    entries.delete(key);
    // A Map keeps insertion order, so the first key is the oldest.
    if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value!);
    entries.set(key, { expires: Date.now() + SEARCH_CACHE_TTL_MS, body });
  }
  return { body, hit: false };
}

export function invalidateSearchCache() {
  generation++;
  entries.clear();
}
