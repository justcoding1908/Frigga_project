import { Booking, type BookingDoc } from '../models/Booking';
import { Event } from '../models/Event';
import { badRequest, conflict, notFound } from '../utils/HttpError';
import { isDuplicateKey } from '../utils/mongo';
import { processRefund, releaseExpiredHolds } from './payment.service';
import { claimSeat, releaseSeat } from './seats';

export const NO_SEATS_LEFT = 'No seats left';
export const ALREADY_BOOKED = 'Already booked';
export const PAYMENT_REQUIRED = 'This event needs payment';

/**
 * Books a seat on a free event without ever exceeding capacity, even under concurrent requests.
 *
 * 1. Claim a seat with a single conditional update (see claimSeat). The event must still be
 *    free at that moment.
 * 2. Insert the active booking. The partial unique index makes a second active booking by the
 *    same user fail with a duplicate key -> "Already booked".
 * 3. If the insert fails for any reason, give the seat back.
 *
 * Because an active booking only ever exists after its seat was claimed, a cancel (which
 * releases one seat per active booking it flips) can never free a seat that wasn't taken.
 */
export async function bookSeat(eventId: string, userId: string): Promise<{ booking: BookingDoc; seatsLeft: number }> {
  const event = await Event.findById(eventId).select('organizer startsAt price');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) === userId) throw badRequest('You cannot book your own event');
  if (event.startsAt <= new Date()) throw badRequest('This event has already started');
  if (event.price > 0) throw badRequest(PAYMENT_REQUIRED);

  await releaseExpiredHolds({ event: event._id });
  const existing = await Booking.findOne({ event: event._id, user: userId, status: { $in: ['pending', 'active'] } });
  if (existing?.status === 'active') throw conflict(ALREADY_BOOKED);
  if (existing) throw conflict('You have a payment in progress for this event');

  // $not $gt also matches events saved before prices existed.
  const claimed = await claimSeat(event._id, { price: { $not: { $gt: 0 } } });
  if (!claimed) {
    const current = await Event.findById(event._id).select('price');
    if (!current) throw notFound('Event not found');
    if (current.price > 0) throw badRequest(PAYMENT_REQUIRED);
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

/**
 * Cancels the user's active booking. The seat is released, and any payment refunded, only if
 * this call is the one that flipped the booking, so a repeated cancel does neither twice.
 */
export async function cancelBooking(eventId: string, userId: string) {
  const event = await Event.findById(eventId).select('startsAt');
  if (!event) throw notFound('Event not found');
  if (event.startsAt <= new Date()) throw badRequest('This event has already started');

  // One update, so a paid booking can't end up cancelled without its refund being recorded.
  const cancelled = await Booking.findOneAndUpdate(
    // Someone already let in can't take their money back.
    { event: event._id, user: userId, status: 'active', checkedInAt: null },
    [
      {
        $set: {
          status: 'cancelled',
          cancelledAt: new Date(),
          refundStatus: { $cond: [{ $gt: ['$paymentId', null] }, 'pending', 'none'] },
        },
      },
    ],
    { new: true },
  );
  if (!cancelled) {
    const admitted = await Booking.exists({ event: event._id, user: userId, status: 'active', checkedInAt: { $ne: null } });
    if (admitted) throw conflict("You've already checked in, so this booking can't be cancelled");
    throw notFound('No active booking for this event');
  }

  const released = await releaseSeat(event._id);
  let refundStatus = cancelled.refundStatus;
  if (refundStatus === 'pending') {
    await processRefund(cancelled._id);
    refundStatus = (await Booking.findById(cancelled._id).select('refundStatus'))?.refundStatus ?? refundStatus;
  }
  return { seatsLeft: released ? released.capacity - released.seatsBooked : 0, refundStatus };
}
