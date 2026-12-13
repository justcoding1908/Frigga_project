import { createApp } from './app';
import { env } from './config/env';
import { connectDb, disconnectDb } from './db/connect';
import { ensureEventIndexes } from './db/indexes';
import { closeLiveStreams } from './services/liveSeats';
import { sweepPayments } from './services/payment.service';
import { logger } from './utils/logger';

async function main() {
  await connectDb(env.MONGO_URI);
  await ensureEventIndexes();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`NearBuzz API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  // Expired payment holds, late payments and unfinished refunds. Never two sweeps at once.
  let sweeping = false;
  const sweeper = setInterval(() => {
    if (sweeping) return;
    sweeping = true;
    sweepPayments()
      .catch((err) => logger.error({ err }, 'Payment sweep failed'))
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
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
