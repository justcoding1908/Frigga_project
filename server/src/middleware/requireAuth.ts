import type { RequestHandler } from 'express';
import { User } from '../models/User';
import { asyncHandler } from '../utils/asyncHandler';
import { AUTH_COOKIE } from '../utils/authCookie';
import { unauthorized } from '../utils/HttpError';
import { verifyToken } from '../utils/jwt';

/**
 * Requires a valid JWT in the httpOnly auth cookie. The role is re-read from the database,
 * so a deleted user or a changed role takes effect immediately.
 */
export const requireAuth: RequestHandler = asyncHandler(async (req, _res, next) => {
  const token: unknown = req.cookies?.[AUTH_COOKIE];
  if (typeof token !== 'string' || token.length === 0) throw unauthorized();

  const payload = verifyToken(token);
  if (!payload) throw unauthorized('Session expired or invalid');

  const user = await User.findById(payload.sub).select('role').lean();
  if (!user) throw unauthorized('Session expired or invalid');

  req.user = { id: String(user._id), role: user.role };
  next();
});
