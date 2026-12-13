import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { HttpError } from '../utils/HttpError';

export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Route not found' });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json(err.details === undefined ? { error: err.message } : { error: err.message, details: err.details });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ error: `Invalid ${err.path}` });
    return;
  }
  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      error: 'Validation failed',
      details: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })),
    });
    return;
  }
  if (typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000) {
    res.status(409).json({ error: 'Duplicate value' });
    return;
  }
  // Malformed JSON body from express.json()
  if (typeof err === 'object' && err !== null && (err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Malformed JSON' });
    return;
  }
  // Other body-parser errors (e.g. 413 payload too large) carry a safe status and message.
  const httpLike = err as { expose?: boolean; status?: number; message?: string } | null;
  if (httpLike?.expose && typeof httpLike.status === 'number' && httpLike.status >= 400 && httpLike.status < 500) {
    res.status(httpLike.status).json({ error: httpLike.message ?? 'Bad request' });
    return;
  }

  // The request log line picks this up, so the stack sits beside the request id.
  res.err = err instanceof Error ? err : new Error(String(err));
  res.status(500).json({ error: 'Internal server error' });
};
