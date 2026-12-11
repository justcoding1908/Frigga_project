import type { RequestHandler } from 'express';
import { env } from '../config/env';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence in depth: browsers send an Origin header on cross-site and same-site
 * state-changing requests, so a non-GET request from any origin other than the client is
 * refused. Requests without an Origin (curl, server-to-server, tests) are not affected and
 * still need the auth cookie.
 */
export const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get('origin');
  if (SAFE_METHODS.has(req.method) || !origin || origin === env.CLIENT_ORIGIN) return next();
  res.status(403).json({ error: 'Origin not allowed' });
};
