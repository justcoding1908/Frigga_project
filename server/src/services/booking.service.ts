import { Booking, type BookingDoc } from '../models/Booking';
import { Event } from '../models/Event';
import { badRequest, conflict, notFound } from '../utils/HttpError';

export const NO_SEATS_LEFT = 'No seats left';
export const ALREADY_BOOKED = 'Already booked';

const isDuplicateKey = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;

/**
 * Books a seat without ever exceeding capacity, even under concurrent requests.
 *
 * 1. Claim a seat with a single conditional update (seatsBooked < capacity). MongoDB applies
 *    the check and the increment atomically on the document, so parallel requests can't
 *    both take the last seat.
 * 2. Insert the active booking. The partial unique index makes a second active booking by the
 *    same user fail with a duplicate key -> "Already booked".
 * 3. If the insert fails for any reason, give the seat back.
 *
 * Because an active booking only ever exists after its seat was claimed, a cancel (which
 * releases one seat per active booking it flips) can never free a seat that wasn't taken.
 */
export async function bookSeat(eventId: string, userId: string): Promise<{ booking: BookingDoc; seatsLeft: number }> {
  const event = await Event.findById(eventId).select('organizer startsAt');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) === userId) throw badRequest('You cannot book your own event');
  if (event.startsAt <= new Date()) throw badRequest('This event has already started');
  if (await Booking.exists({ event: event._id, user: userId, status: 'active' })) throw conflict(ALREADY_BOOKED);

  const claimed = await Event.findOneAndUpdate(
    { _id: event._id, $expr: { $lt: ['$seatsBooked', '$capacity'] } },
    { $inc: { seatsBooked: 1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
  if (!claimed) {
    if (!(await Event.exists({ _id: event._id }))) throw notFound('Event not found');
    throw conflict(NO_SEATS_LEFT);
  }

  try {
    const booking = await Booking.create({ event: event._id, user: userId, status: 'active' });
    return { booking, seatsLeft: claimed.capacity - claimed.seatsBooked };
  } catch (err) {
    await releaseSeat(event._id);
    if (isDuplicateKey(err)) throw conflict(ALREADY_BOOKED);
    throw err;
  }
}

async function releaseSeat(eventId: unknown) {
  return Event.findOneAndUpdate(
    { _id: eventId, seatsBooked: { $gt: 0 } },
    { $inc: { seatsBooked: -1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
}

/**
 * Cancels the user's active booking. The seat is released only if this call is the one that
 * flipped the booking from active to cancelled, so a repeated cancel can't free two seats.
 */
export async function cancelBooking(eventId: string, userId: string): Promise<{ seatsLeft: number }> {
  const event = await Event.findById(eventId).select('startsAt');
  if (!event) throw notFound('Event not found');
  if (event.startsAt <= new Date()) throw badRequest('This event has already started');

  const cancelled = await Booking.findOneAndUpdate(
    { event: event._id, user: userId, status: 'active' },
    { $set: { status: 'cancelled', cancelledAt: new Date() } },
    { new: true },
  );
  if (!cancelled) throw notFound('No active booking for this event');

  const released = await releaseSeat(event._id);
  return { seatsLeft: released ? released.capacity - released.seatsBooked : 0 };
}
