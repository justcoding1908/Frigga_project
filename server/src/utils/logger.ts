import { pino } from 'pino';

/** One JSON object per line, so a log service can search them. Quiet during tests. */
export const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
});
