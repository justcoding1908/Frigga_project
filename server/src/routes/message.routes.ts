import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as messages from '../controllers/message.controller';
import { requireAuth } from '../middleware/requireAuth';
import { validate } from '../middleware/validate';
import { idParams } from '../schemas/common';
import { createMessageBody, messageParams } from '../schemas/message';
import { asyncHandler } from '../utils/asyncHandler';

// Per account, not per address: it must run after requireAuth.
const postLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user!.id,
  message: { error: 'You are posting too fast. Please wait a minute.' },
});

/** Mounted at /api. */
export const messageRouter = Router();

messageRouter.get('/events/:id/messages', validate({ params: idParams }), asyncHandler(messages.listMessages));
messageRouter.post(
  '/events/:id/messages',
  requireAuth,
  postLimiter,
  validate({ params: idParams, body: createMessageBody }),
  asyncHandler(messages.createMessage),
);
messageRouter.delete(
  '/events/:id/messages/:messageId',
  requireAuth,
  validate({ params: messageParams }),
  asyncHandler(messages.deleteMessage),
);
