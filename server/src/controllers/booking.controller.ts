import type { Request, Response } from 'express';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import type { ConfirmCheckoutBody, EventBookingParams } from '../schemas/booking';
import { bookSeat, cancelBooking } from '../services/booking.service';
import { abandonCheckout, confirmCheckout, simulatePayment, startCheckout } from '../services/payment.service';
import { forbidden, notFound } from '../utils/HttpError';

/** POST /events/:id/bookings — "Book a Seat" */
export async function createBooking(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  const { booking, seatsLeft } = await bookSeat(id, req.user!.id);
  res.status(201).json({ booking, seatsLeft });
}

/** DELETE /events/:id/bookings/me — "Cancel Booking" */
export async function cancelMyBooking(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  const { seatsLeft, refundStatus } = await cancelBooking(id, req.user!.id);
  res.json({ cancelled: true, seatsLeft, refundStatus });
}

/** POST /events/:id/checkout — holds a seat and opens a payment order. */
export async function createCheckout(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.status(201).json({ checkout: await startCheckout(id, req.user!.id) });
}

/** POST /events/:id/checkout/confirm */
export async function confirmPayment(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.json(await confirmCheckout(id, req.user!.id, req.valid!.body as ConfirmCheckoutBody));
}

/** POST /events/:id/checkout/simulate — simulated mode's stand-in for paying. */
export async function payCheckoutSimulated(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.json({ proof: await simulatePayment(id, req.user!.id) });
}

/** DELETE /events/:id/checkout — the payment window was closed. */
export async function cancelCheckout(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  res.json(await abandonCheckout(id, req.user!.id));
}

/** GET /bookings/me — the user's active bookings (newest first), seats held for payment, and refunds. */
export async function listMyBookings(req: Request, res: Response) {
  const bookings = await Booking.find({ user: req.user!.id, status: 'active' })
    .sort({ createdAt: -1 })
    .populate({ path: 'event', populate: { path: 'organizer', select: 'name' } });
  // Kept apart from bookings: the event behind a refund may no longer exist.
  const refunded = await Booking.find({ user: req.user!.id, refundStatus: { $in: ['pending', 'refunded'] } }).sort({
    cancelledAt: -1,
  });
  const holds = await Booking.find({ user: req.user!.id, status: 'pending', holdExpiresAt: { $gt: new Date() } });
  res.json({
    holds: holds.map((h) => ({ eventId: String(h.event), amountPaid: h.amountPaid })),
    bookings: bookings.filter((b) => b.event !== null),
    refunds: refunded.map((b) => ({
      id: String(b._id),
      eventTitle: b.eventTitle ?? 'Event',
      amountPaid: b.amountPaid,
      refundStatus: b.refundStatus,
      cancelledAt: b.cancelledAt,
    })),
  });
}

/** GET /events/:id/bookings — attendee list, for the event's organizer only. */
export async function listEventBookings(req: Request, res: Response) {
  const { id } = req.valid!.params as EventBookingParams;
  const event = await Event.findById(id).select('organizer');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) !== req.user!.id) throw forbidden('You can only view bookings for your own events');

  const bookings = await Booking.find({ event: event._id, status: 'active' })
    .sort({ createdAt: 1 })
    .populate('user', 'name email');
  res.json({ bookings });
}
