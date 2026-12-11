import { createApp } from './app';
import { env } from './config/env';
import { connectDb, disconnectDb } from './db/connect';

async function main() {
  await connectDb(env.MONGO_URI);
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`NearBuzz API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = () => {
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
