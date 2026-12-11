import type { Request, Response } from 'express';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import type { EventBookingParams } from '../schemas/booking';
import { bookSeat, cancelBooking } from '../services/booking.service';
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
  const { seatsLeft } = await cancelBooking(id, req.user!.id);
  res.json({ cancelled: true, seatsLeft });
}

/** GET /bookings/me — the user's active bookings with event details, newest first. */
export async function listMyBookings(req: Request, res: Response) {
  const bookings = await Booking.find({ user: req.user!.id, status: 'active' })
    .sort({ createdAt: -1 })
    .populate({ path: 'event', populate: { path: 'organizer', select: 'name' } });
  res.json({ bookings: bookings.filter((b) => b.event !== null) });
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
