import { Router } from 'express';
import * as tickets from '../controllers/ticket.controller';
import { requireAuth } from '../middleware/requireAuth';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { eventBookingParams } from '../schemas/booking';
import { checkInBody } from '../schemas/ticket';
import { asyncHandler } from '../utils/asyncHandler';

/** Mounted at /api. */
export const ticketRouter = Router();

const organizerOnly = [requireAuth, requireRole('organizer')];

ticketRouter.get('/events/:id/ticket', requireAuth, validate({ params: eventBookingParams }), asyncHandler(tickets.showTicket));
ticketRouter.get('/events/:id/checkin', ...organizerOnly, validate({ params: eventBookingParams }), asyncHandler(tickets.showCheckIns));
ticketRouter.post(
  '/events/:id/checkin',
  ...organizerOnly,
  validate({ params: eventBookingParams, body: checkInBody }),
  asyncHandler(tickets.admit),
);
