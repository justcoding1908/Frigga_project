import mongoose from 'mongoose';
import { env } from '../config/env';
import { connectDb, disconnectDb } from '../db/connect';
import { seatReport } from './seatReport';

/** Exits with code 1 if any event's seat count disagrees with its bookings. Changes nothing. */
async function main() {
  // A check shouldn't build indexes on the database it is looking at.
  mongoose.set('autoIndex', false);
  mongoose.set('autoCreate', false);
  await connectDb(env.MONGO_URI);

  const { checked, mismatches } = await seatReport();
  for (const m of mismatches) {
    console.log(`${m.title} (${m.eventId}): counts ${m.seatsBooked}/${m.capacity}, has ${m.active} active and ${m.pending} pending bookings`);
  }
  console.log(`${checked} events checked, ${mismatches.length} mismatched`);
  if (mismatches.length > 0) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
