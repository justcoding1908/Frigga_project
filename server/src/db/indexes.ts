import { Event } from '../models/Event';

/** Replaced by the compound location index; existing databases still have it. */
const OLD_INDEXES = ['location_2dsphere'];

/** Builds the indexes in the model, then removes the ones they replaced. */
export async function ensureEventIndexes() {
  // New ones first, so there is never a moment when search has no location index.
  await Event.createIndexes();
  const existing = new Set((await Event.collection.indexes()).map((i) => i.name));
  for (const name of OLD_INDEXES) {
    if (existing.has(name)) await Event.collection.dropIndex(name);
  }
}
