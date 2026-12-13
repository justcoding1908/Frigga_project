import type { FilterQuery } from 'mongoose';
import { Event, type EventAttrs } from '../models/Event';
import { publishSeats } from './liveSeats';
import { invalidateSearchCache } from './searchCache';

/**
 * Takes a seat with one conditional update (seatsBooked < capacity). MongoDB applies the check
 * and the increment atomically, so parallel requests can't both take the last seat.
 */
export async function claimSeat(eventId: unknown, extra: FilterQuery<EventAttrs> = {}) {
  const event = await Event.findOneAndUpdate(
    { ...extra, _id: eventId, $expr: { $lt: ['$seatsBooked', '$capacity'] } },
    { $inc: { seatsBooked: 1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
  if (event) {
    // Cleared first, so a page that refetches on hearing the news gets the new count.
    invalidateSearchCache();
    publishSeats(event);
  }
  return event;
}

/** Gives one seat back. Call only after flipping a booking that held one. */
export async function releaseSeat(eventId: unknown) {
  const event = await Event.findOneAndUpdate(
    { _id: eventId, seatsBooked: { $gt: 0 } },
    { $inc: { seatsBooked: -1 } },
    { new: true, projection: { capacity: 1, seatsBooked: 1 } },
  );
  if (event) {
    // Cleared first, so a page that refetches on hearing the news gets the new count.
    invalidateSearchCache();
    publishSeats(event);
  }
  return event;
}
