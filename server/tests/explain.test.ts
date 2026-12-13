import { describe, expect, it } from 'vitest';
import { ensureEventIndexes } from '../src/db/indexes';
import { Event } from '../src/models/Event';
import { explainSearches } from '../src/scripts/explainSearches';
import { seedDatabase } from '../src/scripts/seedData';

const names = async () => (await Event.collection.indexes()).map((i) => i.name);
const COMPOUND = 'location_2dsphere_category_1_startsAt_1';

describe('search indexes', () => {
  it('replaces the old location-only index on an existing database', async () => {
    await Event.collection.createIndex({ location: '2dsphere' });
    await ensureEventIndexes();
    expect(await names()).toContain(COMPOUND);
    expect(await names()).not.toContain('location_2dsphere');
    // Running again changes nothing.
    await ensureEventIndexes();
    expect(await names()).toContain(COMPOUND);
  });

  it('every search uses the compound index, never a full scan', async () => {
    await seedDatabase();
    await ensureEventIndexes();
    for (const search of await explainSearches()) {
      expect(search.indexes, search.name).toContain(COMPOUND);
      expect(search.stages).not.toContain('COLLSCAN');
      expect(search.returned).toBeGreaterThan(0);
    }
  });
});
