import { createApp } from './app';
import { env } from './config/env';
import { connectDb, disconnectDb } from './db/connect';
import { ensureEventIndexes } from './db/indexes';
import { closeLiveStreams } from './services/liveSeats';
import { sweepPayments } from './services/payment.service';

async function main() {
  await connectDb(env.MONGO_URI);
  await ensureEventIndexes();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`NearBuzz API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  // Expired payment holds, late payments and unfinished refunds. Never two sweeps at once.
  let sweeping = false;
  const sweeper = setInterval(() => {
    if (sweeping) return;
    sweeping = true;
    sweepPayments()
      .catch((err) => console.error('Payment sweep failed:', err))
      .finally(() => (sweeping = false));
  }, 60_000);

  const shutdown = () => {
    clearInterval(sweeper);
    closeLiveStreams();
    server.close(() => {
      void disconnectDb().finally(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
