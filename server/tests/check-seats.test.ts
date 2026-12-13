import { describe, expect, it } from 'vitest';
import { Booking } from '../src/models/Booking';
import { Event } from '../src/models/Event';
import { seatReport } from '../src/scripts/seatReport';
import { seedDatabase } from '../src/scripts/seedData';

const check = () => seatReport({ settleMs: 0 });

describe('seat check', () => {
  it('finds nothing wrong in freshly seeded data', async () => {
    const { events } = await seedDatabase();
    expect(await check()).toEqual({ checked: events.length, mismatches: [] });
  });

  it('counts pending holds as taken and ignores cancelled bookings', async () => {
    await seedDatabase();
    const [held, cancelled] = await Booking.find({ status: 'active' }).limit(2);
    await Booking.updateOne({ _id: held!._id }, { status: 'pending' });
    expect((await check()).mismatches).toEqual([]);

    await Booking.updateOne({ _id: cancelled!._id }, { status: 'cancelled' });
    const { mismatches } = await check();
    expect(mismatches).toHaveLength(1);
    expect(mismatches[0]!.eventId).toBe(String(cancelled!.event));
    expect(mismatches[0]!.seatsBooked - mismatches[0]!.active - mismatches[0]!.pending).toBe(1);
  });

  it('reports a count that is too high or too low, and changes nothing', async () => {
    await seedDatabase();
    const [a, b] = await Event.find({ seatsBooked: { $gt: 0 } }).limit(2);
    await Event.updateOne({ _id: a!._id }, { $inc: { seatsBooked: 3 } });
    await Event.updateOne({ _id: b!._id }, { $inc: { seatsBooked: -1 } });

    const { mismatches } = await check();
    expect(mismatches.map((m) => m.eventId).sort()).toEqual([String(a!._id), String(b!._id)].sort());
    expect((await Event.findById(a!._id))!.seatsBooked).toBe(a!.seatsBooked + 3);
  });

  it('does not report a booking that is saved a moment after its seat was taken', async () => {
    const { events } = await seedDatabase();
    const event = events.find((e) => e.seatsBooked < e.capacity)!;
    await Event.updateOne({ _id: event._id }, { $inc: { seatsBooked: 1 } });
    const report = seatReport({ settleMs: 500 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    await Booking.create({ event: event._id, user: event.organizer, status: 'active' });
    expect((await report).mismatches).toEqual([]);
  });
});
