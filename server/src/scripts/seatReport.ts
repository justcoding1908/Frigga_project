import { Booking } from '../models/Booking';
import { Event } from '../models/Event';

export interface SeatMismatch {
  eventId: string;
  title: string;
  capacity: number;
  seatsBooked: number;
  active: number;
  /** Unpaid holds. They occupy a seat too. */
  pending: number;
}

async function compare(ids?: string[]) {
  const [events, counts] = await Promise.all([
    Event.find(ids ? { _id: { $in: ids } } : {}).select('title capacity seatsBooked').lean(),
    Booking.aggregate<{ _id: { event: unknown; status: 'active' | 'pending' }; n: number }>([
      { $match: { status: { $in: ['active', 'pending'] } } },
      { $group: { _id: { event: '$event', status: '$status' }, n: { $sum: 1 } } },
    ]),
  ]);
  const held = new Map(counts.map((c) => [`${String(c._id.event)}:${c._id.status}`, c.n]));

  const mismatches: SeatMismatch[] = [];
  for (const e of events) {
    const eventId = String(e._id);
    const active = held.get(`${eventId}:active`) ?? 0;
    const pending = held.get(`${eventId}:pending`) ?? 0;
    if (e.seatsBooked !== active + pending) {
      mismatches.push({ eventId, title: e.title, capacity: e.capacity, seatsBooked: e.seatsBooked, active, pending });
    }
  }
  return { checked: events.length, mismatches };
}

/**
 * Checks every event's seat count against its bookings. Only reads.
 *
 * A booking being made right now has taken its seat a moment before the booking is saved, so
 * anything that looks wrong is looked at a second time before it is reported.
 */
export async function seatReport({ settleMs = 1000 } = {}) {
  const first = await compare();
  if (first.mismatches.length === 0) return first;
  await new Promise((resolve) => setTimeout(resolve, settleMs));
  const second = await compare(first.mismatches.map((m) => m.eventId));
  return { checked: first.checked, mismatches: second.mismatches };
}
