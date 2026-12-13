import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { requireTrustedOrigin } from './middleware/requireTrustedOrigin';
import { apiRouter } from './routes';
import { logger } from './utils/logger';

export function createApp({ log = logger }: { log?: Logger } = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  // First, so that refused requests are logged too.
  app.use(requestLogger(log));
  // X-Forwarded-For is ignored unless TRUST_PROXY says there is a proxy: otherwise clients could
  // spoof their IP and dodge the auth rate limit.
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(requireTrustedOrigin);

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
