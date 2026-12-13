import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { Booking } from '../models/Booking';
import { Event } from '../models/Event';
import { badRequest, conflict, forbidden, notFound } from '../utils/HttpError';

const INVALID = 'This is not a valid ticket';

// The "ticket:" prefix keeps these signatures apart from anything else signed with the secret.
const sign = (bookingId: string) =>
  createHmac('sha256', env.JWT_SECRET).update(`ticket:${bookingId}`).digest('base64url').slice(0, 16);

export const ticketCode = (bookingId: string) => `${bookingId}.${sign(bookingId)}`;

/** The booking id inside a genuine code, otherwise null. */
export function readTicketCode(code: string): string | null {
  const match = /^([a-f0-9]{24})\.([A-Za-z0-9_-]{16})$/.exec(code.trim());
  if (!match) return null;
  const [, bookingId, signature] = match as unknown as [string, string, string];
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(bookingId))) ? bookingId : null;
}

/** The signed-in user's ticket for an event they have booked. */
export async function getTicket(eventId: string, userId: string) {
  const booking = await Booking.findOne({ event: eventId, user: userId, status: 'active' });
  if (!booking) throw notFound('No active booking for this event');
  return { code: ticketCode(String(booking._id)), checkedInAt: booking.checkedInAt ?? null };
}

async function ownEvent(eventId: string, organizerId: string) {
  const event = await Event.findById(eventId).select('organizer endsAt title');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) !== organizerId) throw forbidden('You can only check people in to your own events');
  return event;
}

async function counts(eventId: string) {
  const [arrived, total] = await Promise.all([
    Booking.countDocuments({ event: eventId, status: 'active', checkedInAt: { $ne: null } }),
    Booking.countDocuments({ event: eventId, status: 'active' }),
  ]);
  return { arrived, total };
}

export async function checkInStats(eventId: string, organizerId: string) {
  const event = await ownEvent(eventId, organizerId);
  return { title: event.title, ...(await counts(eventId)) };
}

/**
 * Lets one ticket in, once. The "not yet checked in" test and the write are a single update, so
 * two scans of the same code at the same moment can't both succeed.
 */
export async function checkIn(eventId: string, organizerId: string, code: string) {
  const event = await ownEvent(eventId, organizerId);
  const bookingId = readTicketCode(code);
  if (!bookingId) throw badRequest(INVALID);
  if (event.endsAt <= new Date()) throw badRequest('This event has ended');

  const admitted = await Booking.findOneAndUpdate(
    { _id: bookingId, event: event._id, status: 'active', checkedInAt: null },
    { $set: { checkedInAt: new Date() } },
    { new: true },
  ).populate<{ user: { name: string } }>('user', 'name');
  if (admitted) {
    return { name: admitted.user.name, checkedInAt: admitted.checkedInAt, ...(await counts(eventId)) };
  }

  const booking = await Booking.findById(bookingId).populate<{ user: { name: string } | null }>('user', 'name');
  if (!booking) throw badRequest(INVALID);
  if (String(booking.event) !== String(event._id)) throw conflict('This ticket is for a different event');
  if (booking.status !== 'active') throw conflict('This booking is not active');
  throw conflict(`${booking.user?.name ?? 'This person'} is already checked in`);
}
