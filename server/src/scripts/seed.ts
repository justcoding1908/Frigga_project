import { env } from '../config/env';
import { connectDb, disconnectDb } from '../db/connect';
import { SEED_ACCOUNTS, SEED_CENTER, SEED_PASSWORD, SEED_RADIUS_KM, isEmptyDatabase, seedDatabase } from './seedData';

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is production. The seed wipes users, events and bookings.');
  }
  const isLocal = /^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//.test(env.MONGO_URI);
  // With --if-empty nothing can be lost, so it is allowed on any database.
  const onlyIfEmpty = process.argv.includes('--if-empty');
  if (!isLocal && !onlyIfEmpty && !process.argv.includes('--force')) {
    throw new Error(
      'Refusing to seed a non-local MONGO_URI: the seed wipes users, events and bookings.\n' +
        'If this is a disposable dev database, run: npm run seed -- --force',
    );
  }

  await connectDb(env.MONGO_URI);
  if (onlyIfEmpty && !(await isEmptyDatabase())) {
    console.log('The database already has data, so nothing was seeded.');
    return;
  }
  console.log(`Seeding ${env.MONGO_URI.replace(/\/\/[^@]*@/, '//***@')} …`);

  const { users, events, bookings } = await seedDatabase();
  const full = events.filter((e) => e.seatsBooked >= e.capacity);
  const nearlyFull = events.filter((e) => e.seatsBooked < e.capacity && e.capacity - e.seatsBooked <= 2);
  const categories = new Set(events.map((e) => e.category));

  console.log(`\nCreated ${users.length} users, ${events.length} events and ${bookings.length} bookings`);
  console.log(`  ${categories.size} categories, ${nearlyFull.length} nearly full, ${full.length} full`);
  console.log(`  all within ${SEED_RADIUS_KM} km of ${SEED_CENTER.name} (lat ${SEED_CENTER.lat}, lng ${SEED_CENTER.lng})`);
  console.log(`\nDemo logins (password: ${SEED_PASSWORD})`);
  for (const a of SEED_ACCOUNTS) console.log(`  ${a.role.padEnd(9)} ${a.email}`);
  console.log(`\nTry: GET /api/events?lat=${SEED_CENTER.lat}&lng=${SEED_CENTER.lng}&radiusKm=${SEED_RADIUS_KM}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
