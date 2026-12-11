import type { RequestHandler } from 'express';
import type { Role } from '../models/User';
import { forbidden, unauthorized } from '../utils/HttpError';

/** Use after requireAuth. */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden(`Requires role: ${roles.join(' or ')}`));
    next();
  };
