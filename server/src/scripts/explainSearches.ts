import { Event } from '../models/Event';
import { searchFilter } from '../services/eventSearch';
import { SEED_CENTER, SEED_RADIUS_KM } from './seedData';

interface Stage {
  stage?: string;
  indexName?: string;
  inputStage?: Stage;
  inputStages?: Stage[];
}

/** The plan is a tree; this flattens it from the top down. */
function walk(stage: Stage | undefined, found: Stage[] = []): Stage[] {
  if (!stage) return found;
  found.push(stage);
  walk(stage.inputStage, found);
  for (const child of stage.inputStages ?? []) walk(child, found);
  return found;
}

/** Runs explain() on the searches the app makes, around the seed data's town. */
export async function explainSearches() {
  const where = { lat: SEED_CENTER.lat, lng: SEED_CENTER.lng, radiusKm: SEED_RADIUS_KM };
  const week = new Date(Date.now() + 7 * 864e5);
  const searches = [
    { name: 'Nearby upcoming events', query: where },
    { name: 'Nearby, one category', query: { ...where, category: 'music' as const } },
    { name: 'Nearby, one category, next 7 days', query: { ...where, category: 'music' as const, to: week } },
  ];

  const results = [];
  for (const { name, query } of searches) {
    // 21 = a page of 20 plus one, as GET /events asks for.
    const raw = (await Event.find(searchFilter(query)).limit(21).explain('executionStats')) as unknown as {
      queryPlanner: { winningPlan: Stage & { queryPlan?: Stage } };
      executionStats: { nReturned: number; totalKeysExamined: number; totalDocsExamined: number; executionTimeMillis: number };
    };
    const stages = walk(raw.queryPlanner.winningPlan.queryPlan ?? raw.queryPlanner.winningPlan);
    results.push({
      name,
      stages: stages.map((s) => s.stage!),
      indexes: [...new Set(stages.flatMap((s) => (s.indexName ? [s.indexName] : [])))],
      keysExamined: raw.executionStats.totalKeysExamined,
      docsExamined: raw.executionStats.totalDocsExamined,
      returned: raw.executionStats.nReturned,
      millis: raw.executionStats.executionTimeMillis,
      raw,
    });
  }
  return results;
}
