import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import * as auth from '../controllers/auth.controller';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { loginBody, registerBody } from '../schemas/auth';
import { asyncHandler } from '../utils/asyncHandler';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' },
  skip: () => env.NODE_ENV === 'test',
});

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate({ body: registerBody }), asyncHandler(auth.register));
authRouter.post('/login', authLimiter, validate({ body: loginBody }), asyncHandler(auth.login));
authRouter.post('/logout', auth.logout);
authRouter.get('/me', requireAuth, asyncHandler(auth.me));
