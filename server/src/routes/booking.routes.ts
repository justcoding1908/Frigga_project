import { Router } from 'express';
import * as bookings from '../controllers/booking.controller';
import { requireAuth } from '../middleware/requireAuth';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { eventBookingParams } from '../schemas/booking';
import { asyncHandler } from '../utils/asyncHandler';

/** Mounted at /api. */
export const bookingRouter = Router();

bookingRouter.post(
  '/events/:id/bookings',
  requireAuth,
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.createBooking),
);
bookingRouter.delete(
  '/events/:id/bookings/me',
  requireAuth,
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.cancelMyBooking),
);
bookingRouter.get(
  '/events/:id/bookings',
  requireAuth,
  requireRole('organizer'),
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.listEventBookings),
);
bookingRouter.get('/bookings/me', requireAuth, asyncHandler(bookings.listMyBookings));
