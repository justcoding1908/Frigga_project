import type { FilterQuery } from 'mongoose';
import { Event, type EventAttrs } from '../models/Event';

/**
 * Takes a seat with one conditional update (seatsBooked < capacity). MongoDB applies the check
 * and the increment atomically, so parallel requests can't both take the last seat.
 */
export function claimSeat(eventId: unknown, extra: FilterQuery<EventAttrs> = {}) {
  return Event.findOneAndUpdate(
    { ...extra, _id: eventId, $expr: { $lt: ['$seatsBooked', '$capacity'] } },
    { $inc: { seatsBooked: 1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
}

/** Gives one seat back. Call only after flipping a booking that held one. */
export function releaseSeat(eventId: unknown) {
  return Event.findOneAndUpdate(
    { _id: eventId, seatsBooked: { $gt: 0 } },
    { $inc: { seatsBooked: -1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
}
