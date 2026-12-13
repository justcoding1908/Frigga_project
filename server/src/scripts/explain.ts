import { env } from '../config/env';
import { connectDb, disconnectDb } from '../db/connect';
import { Event } from '../models/Event';
import { explainSearches } from './explainSearches';

/** Prints how MongoDB runs the event search. Only reads. Add --full for the raw explain() output. */
async function main() {
  await connectDb(env.MONGO_URI);
  console.log(`${await Event.estimatedDocumentCount()} events in the database\n`);
  console.log('Indexes on events:');
  for (const i of await Event.collection.indexes()) console.log(`  ${i.name}  ${JSON.stringify(i.key)}`);

  for (const s of await explainSearches()) {
    console.log(`\n${s.name}`);
    console.log(`  stages:        ${s.stages.join(' -> ')}`);
    console.log(`  index used:    ${s.indexes.join(', ') || 'none (collection scan)'}`);
    console.log(`  keys examined: ${s.keysExamined}`);
    console.log(`  docs examined: ${s.docsExamined}`);
    console.log(`  returned:      ${s.returned}`);
    console.log(`  time:          ${s.millis} ms`);
    if (process.argv.includes('--full')) console.log(JSON.stringify(s.raw, null, 2));
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
