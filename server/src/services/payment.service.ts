import type { FilterQuery } from 'mongoose';
import { isSimulatedPayments } from '../config/env';
import { Booking, HOLD_MINUTES, LATE_PAYMENT_WINDOW_MINUTES, type BookingAttrs, type BookingDoc } from '../models/Booking';
import { Event } from '../models/Event';
import { badRequest, conflict, HttpError, notFound } from '../utils/HttpError';
import { isDuplicateKey } from '../utils/mongo';
import { razorpay, type RazorpayPayment } from './razorpay';
import { claimSeat, releaseSeat } from './seats';
import { paySimulatedOrder } from './simulatedGateway';

const REFUND_LOCK_MS = 2 * 60_000;
const PAID_STATUSES = ['authorized', 'captured'];
/** Most released holds asked about in one sweep. */
const RECHECK_BATCH = 50;

const notConfigured = () => new HttpError(503, 'Payments are not set up on this server');

/**
 * Sends a refund that is marked pending. Safe to call any number of times: a short lock stops
 * two callers working on it together, and Razorpay is asked what was already refunded first.
 * A failure leaves it pending for the next sweep.
 */
export async function processRefund(bookingId: unknown): Promise<void> {
  if (!razorpay.isConfigured()) return;
  const now = new Date();
  const booking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      refundStatus: 'pending',
      $or: [{ refundLockedUntil: null }, { refundLockedUntil: { $lt: now } }],
    },
    { $set: { refundLockedUntil: new Date(now.getTime() + REFUND_LOCK_MS) } },
    { new: true },
  );
  if (!booking?.paymentId) return;

  try {
    let payment = await razorpay.fetchPayment(booking.paymentId);
    if (payment.status === 'authorized') payment = await razorpay.capture(payment.id, payment.amount);
    const owed = booking.amountPaid * 100 - payment.amount_refunded;
    if (owed > 0) await razorpay.refund(payment.id, owed);
    await Booking.updateOne({ _id: booking._id }, { $set: { refundStatus: 'refunded' } });
  } catch (err) {
    console.error(`Refund for booking ${String(booking._id)} will be retried:`, (err as Error).message);
  }
}

/** Keeps the money trail for a payment we can't honour, and sends it back. */
async function refundUnusable(booking: BookingDoc, paymentId: string) {
  await Booking.updateOne(
    { _id: booking._id, status: 'cancelled', paymentId: null },
    { $set: { paymentId, refundStatus: 'pending' } },
  );
  await processRefund(booking._id);
}

/** Flips a booking to active for this payment. False if it was not in the expected state. */
async function activate(filter: FilterQuery<BookingAttrs>, paymentId: string) {
  return !!(await Booking.findOneAndUpdate(filter, {
    $set: { status: 'active', paymentId, holdExpiresAt: null, cancelledAt: null },
  }));
}

/** Confirmation and a sweep can capture the same payment at once: losing that race is fine. */
async function capture(payment: RazorpayPayment) {
  try {
    await razorpay.capture(payment.id, payment.amount);
  } catch (err) {
    if ((await razorpay.fetchPayment(payment.id)).status !== 'captured') throw err;
  }
}

const settling = new Map<string, Promise<void>>();

/**
 * Applies a successful payment to its booking. Confirmation and the sweeps can arrive at once,
 * so calls for one booking run one after another: otherwise one could refund a payment while
 * another is halfway through booking the seat. This covers a single server process; the
 * conditional updates below still protect seats and money if there are ever several.
 */
function settle(bookingId: unknown, payment: RazorpayPayment): Promise<void> {
  const key = String(bookingId);
  const run = (settling.get(key) ?? Promise.resolve()).catch(() => undefined).then(() => settleNow(bookingId, payment));
  settling.set(key, run);
  const forget = () => {
    if (settling.get(key) === run) settling.delete(key);
  };
  run.then(forget, forget);
  return run;
}

async function settleNow(bookingId: unknown, payment: RazorpayPayment): Promise<void> {
  const booking = await Booking.findById(bookingId);
  if (!booking) return;
  if (payment.order_id !== booking.orderId || payment.amount !== booking.amountPaid * 100) {
    throw badRequest('This payment does not match the booking');
  }
  // A payment already recorded has been dealt with.
  if (booking.paymentId) return;
  if (payment.status === 'authorized') await capture(payment);

  const event = await Event.findById(booking.event).select('startsAt price');

  if (booking.status === 'pending') {
    try {
      if (await activate({ _id: booking._id, status: 'pending' }, payment.id)) return;
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      // The user already has an active booking: give the held seat and this money back.
      const flipped = await Booking.findOneAndUpdate(
        { _id: booking._id, status: 'pending' },
        { $set: { status: 'cancelled', cancelledAt: new Date() } },
      );
      if (flipped) await releaseSeat(booking.event);
      return refundUnusable(booking, payment.id);
    }
    // Someone else changed it first: look again.
    return settleNow(bookingId, payment);
  }

  if (booking.status !== 'cancelled') return;

  // Paid after the hold was released: book again if there is still a seat at the price paid,
  // otherwise refund. The price check stops an old order being used to buy at an old price.
  if (event && event.startsAt > new Date() && (await claimSeat(event._id, { price: booking.amountPaid }))) {
    try {
      if (await activate({ _id: booking._id, status: 'cancelled', paymentId: null }, payment.id)) return;
      await releaseSeat(event._id);
      return;
    } catch (err) {
      await releaseSeat(event._id);
      if (!isDuplicateKey(err)) throw err;
    }
  }
  await refundUnusable(booking, payment.id);
}

/**
 * Ends a pending hold. Razorpay is asked first: if the money arrived (say the browser closed
 * right after paying) the booking is confirmed instead of released.
 */
export async function releaseHold(booking: BookingDoc): Promise<void> {
  if (booking.orderId) {
    // If this throws, the hold stays: releasing a paid seat would be worse than waiting.
    const payments = await razorpay.orderPayments(booking.orderId);
    const paid = payments.find((p) => PAID_STATUSES.includes(p.status));
    if (paid) return settle(booking._id, paid);
  }
  const flipped = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending' },
    { $set: { status: 'cancelled', cancelledAt: new Date() } },
  );
  if (flipped) await releaseSeat(booking.event);
}

export async function releaseExpiredHolds(filter: FilterQuery<BookingAttrs> = {}): Promise<void> {
  const expired = await Booking.find({ ...filter, status: 'pending', holdExpiresAt: { $lt: new Date() } });
  for (const booking of expired) {
    try {
      await releaseHold(booking);
    } catch (err) {
      console.error(`Hold ${String(booking._id)} will be checked again:`, (err as Error).message);
    }
  }
}

/**
 * Looks for money that arrived after a hold was released. Each one is asked about for a while
 * after its expiry, and at least once after that, so an outage can't make us forget it.
 */
async function recheckReleasedHolds() {
  const windowStart = new Date(Date.now() - LATE_PAYMENT_WINDOW_MINUTES * 60_000);
  const released = await Booking.find({
    status: 'cancelled',
    paymentId: null,
    orderId: { $ne: null },
    lateCheckDone: { $ne: true },
  })
    .sort({ holdExpiresAt: -1 })
    .limit(RECHECK_BATCH);
  for (const booking of released) {
    try {
      const paid = (await razorpay.orderPayments(booking.orderId!)).find((p) => PAID_STATUSES.includes(p.status));
      if (paid) await settle(booking._id, paid);
      else if (!(booking.holdExpiresAt && booking.holdExpiresAt > windowStart)) {
        await Booking.updateOne({ _id: booking._id }, { $set: { lateCheckDone: true } });
      }
    } catch (err) {
      console.error(`Late payment check for ${String(booking._id)} failed:`, (err as Error).message);
    }
  }
}

/** The periodic clean-up: expired holds, late payments and unfinished refunds. */
export async function sweepPayments(): Promise<void> {
  if (!razorpay.isConfigured()) return;
  await releaseExpiredHolds();
  // Refunds before the late-payment checks, so a pile of released holds can't delay them.
  for (const { _id } of await Booking.find({ refundStatus: 'pending' }).select('_id')) await processRefund(_id);
  await recheckReleasedHolds();
}

function checkoutDetails(booking: BookingDoc) {
  return {
    orderId: booking.orderId!,
    amount: booking.amountPaid * 100,
    currency: 'INR' as const,
    keyId: razorpay.keyId(),
    simulated: isSimulatedPayments,
    // A duration, not a time, so the buyer's clock doesn't matter.
    expiresInSeconds: Math.max(0, Math.floor((booking.holdExpiresAt!.getTime() - Date.now()) / 1000)),
  };
}

/** Holds a seat and opens a Razorpay order for it. Calling again returns the same order. */
export async function startCheckout(eventId: string, userId: string) {
  const event = await Event.findById(eventId).select('organizer startsAt price title');
  if (!event) throw notFound('Event not found');
  if (String(event.organizer) === userId) throw badRequest('You cannot book your own event');
  if (event.startsAt <= new Date()) throw badRequest('This event has already started');
  if (!(event.price > 0)) throw badRequest('This event is free');
  if (!razorpay.isConfigured()) throw notConfigured();

  await releaseExpiredHolds({ event: event._id });

  const existing = await Booking.find({ event: event._id, user: userId, status: { $in: ['pending', 'active'] } });
  if (existing.some((b) => b.status === 'active')) throw conflict('Already booked');
  let pending: BookingDoc | undefined = existing[0];
  if (pending?.orderId && !razorpay.ownsOrder(pending.orderId)) {
    // Left over from the other payment mode: end it (or confirm it, if it was paid) and start again.
    await releaseHold(pending);
    if (await Booking.exists({ event: event._id, user: userId, status: 'active' })) throw conflict('Already booked');
    pending = undefined;
  }
  if (pending) {
    if (!pending.orderId) throw conflict('Checkout is already starting. Try again in a moment.');
    // It may have been paid without us hearing: never offer a paid order again.
    const paid = (await razorpay.orderPayments(pending.orderId)).find((p) => PAID_STATUSES.includes(p.status));
    if (paid) {
      await settle(pending._id, paid);
      throw conflict('Your earlier payment went through. Check My Bookings.');
    }
    return checkoutDetails(pending);
  }

  // The price is part of the claim, so the amount charged is the one just read.
  const claimed = await claimSeat(event._id, { price: event.price });
  if (!claimed) {
    const current = await Event.findById(event._id).select('price');
    if (!current) throw notFound('Event not found');
    if (current.price !== event.price) throw conflict('The price has just changed. Please try again.');
    throw conflict('No seats left');
  }

  let booking: BookingDoc;
  try {
    booking = await Booking.create({
      event: event._id,
      user: userId,
      status: 'pending',
      amountPaid: event.price,
      eventTitle: event.title,
      holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
    });
  } catch (err) {
    await releaseSeat(event._id);
    if (isDuplicateKey(err)) throw conflict('Checkout is already starting. Try again in a moment.');
    throw err;
  }

  try {
    const order = await razorpay.createOrder(event.price * 100, String(booking._id));
    const saved = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'pending' },
      { $set: { orderId: order.id } },
      { new: true },
    );
    if (!saved) throw conflict('The checkout was cancelled. Please try again.');
    return checkoutDetails(saved);
  } catch (err) {
    const flipped = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'pending' },
      { $set: { status: 'cancelled', cancelledAt: new Date() } },
    );
    if (flipped) await releaseSeat(event._id);
    throw err;
  }
}

export interface PaymentProof {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export async function confirmCheckout(eventId: string, userId: string, proof: PaymentProof) {
  if (!razorpay.isConfigured()) throw notConfigured();
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = proof;
  if (!razorpay.verifySignature(orderId, paymentId, signature)) throw badRequest('Payment could not be verified');

  const booking = await Booking.findOne({ event: eventId, user: userId, orderId });
  if (!booking) throw notFound('No checkout found for this payment');

  const payment = await razorpay.fetchPayment(paymentId);
  // "refunded" means this payment was already handled and sent back.
  if (PAID_STATUSES.includes(payment.status)) await settle(booking._id, payment);
  else if (payment.status !== 'refunded') throw badRequest('The payment was not completed');

  const current = await Booking.findById(booking._id);
  if (current?.status !== 'active') {
    throw conflict('We could not book your seat, so your payment is being refunded');
  }
  const event = await Event.findById(eventId).select('capacity seatsBooked');
  return { booking: current, seatsLeft: event ? event.capacity - event.seatsBooked : 0 };
}

/** The buyer pressed "Pay" in the pretend payment window. Only routed in simulated mode. */
export async function simulatePayment(eventId: string, userId: string) {
  const booking = await Booking.findOne({
    event: eventId,
    user: userId,
    status: 'pending',
    holdExpiresAt: { $gt: new Date() },
  });
  if (!booking?.orderId) throw conflict('Your seat is no longer held. Please start again.');
  return paySimulatedOrder(booking.orderId, booking.amountPaid * 100);
}

/** The user closed the payment window. */
export async function abandonCheckout(eventId: string, userId: string): Promise<{ booked: boolean }> {
  const pending = await Booking.findOne({ event: eventId, user: userId, status: 'pending' });
  if (pending) await releaseHold(pending);
  return { booked: !!(await Booking.exists({ event: eventId, user: userId, status: 'active' })) };
}

/**
 * Called after an event has been deleted. Bookings that involve money are kept and refunded;
 * the rest are removed.
 */
export async function closeBookingsForDeletedEvent(eventId: unknown): Promise<void> {
  const cancelledAt = new Date();
  // Pending first: a payment confirming meanwhile becomes active and is caught just below.
  await Booking.updateMany({ event: eventId, status: 'pending' }, { $set: { status: 'cancelled', cancelledAt } });
  await Booking.updateMany(
    { event: eventId, status: 'active', paymentId: { $ne: null } },
    { $set: { status: 'cancelled', cancelledAt, refundStatus: 'pending' } },
  );
  await Booking.deleteMany({ event: eventId, orderId: null });
  for (const { _id } of await Booking.find({ event: eventId, refundStatus: 'pending' }).select('_id')) {
    await processRefund(_id);
  }
}
