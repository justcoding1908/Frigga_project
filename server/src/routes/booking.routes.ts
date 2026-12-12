import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { isSimulatedPayments } from '../config/env';
import * as bookings from '../controllers/booking.controller';
import { requireAuth } from '../middleware/requireAuth';
import { requireRole } from '../middleware/requireRole';
import { validate } from '../middleware/validate';
import { confirmCheckoutBody, eventBookingParams } from '../schemas/booking';
import { asyncHandler } from '../utils/asyncHandler';

// Each checkout reserves a seat and calls Razorpay, so one account can't loop on it.
const checkoutLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => req.user!.id,
  message: { error: 'Too many checkout attempts. Please wait a few minutes.' },
});

/** Mounted at /api. */
export const bookingRouter = Router();

bookingRouter.post(
  '/events/:id/bookings',
  requireAuth,
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.createBooking),
);
bookingRouter.post(
  '/events/:id/checkout',
  requireAuth,
  checkoutLimiter,
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.createCheckout),
);
bookingRouter.post(
  '/events/:id/checkout/confirm',
  requireAuth,
  validate({ params: eventBookingParams, body: confirmCheckoutBody }),
  asyncHandler(bookings.confirmPayment),
);
if (isSimulatedPayments) {
  bookingRouter.post(
    '/events/:id/checkout/simulate',
    requireAuth,
    validate({ params: eventBookingParams }),
    asyncHandler(bookings.payCheckoutSimulated),
  );
}
bookingRouter.delete(
  '/events/:id/checkout',
  requireAuth,
  validate({ params: eventBookingParams }),
  asyncHandler(bookings.cancelCheckout),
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
