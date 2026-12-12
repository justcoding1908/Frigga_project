import { createHmac } from 'node:crypto';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { Booking } from '../src/models/Booking';
import { Event } from '../src/models/Event';
import { sweepPayments } from '../src/services/payment.service';
import { razorpay, type RazorpayPayment } from '../src/services/razorpay';
import { inDays, registerAs, type TestAccount } from './helpers';

const app = createApp();

/** An in-memory stand-in for the Razorpay account. */
function fakeRazorpay() {
  const payments = new Map<string, RazorpayPayment>();
  let n = 0;
  const get = (id: string) => {
    const payment = payments.get(id);
    if (!payment) throw new Error('no such payment');
    return { ...payment };
  };
  const spies = {
    createOrder: vi.spyOn(razorpay, 'createOrder').mockImplementation(async () => ({ id: `order_${++n}` })),
    orderPayments: vi
      .spyOn(razorpay, 'orderPayments')
      .mockImplementation(async (orderId) => [...payments.values()].filter((p) => p.order_id === orderId)),
    fetchPayment: vi.spyOn(razorpay, 'fetchPayment').mockImplementation(async (id) => get(id)),
    capture: vi.spyOn(razorpay, 'capture').mockImplementation(async (id) => {
      payments.get(id)!.status = 'captured';
      return get(id);
    }),
    refund: vi.spyOn(razorpay, 'refund').mockImplementation(async (id, amount) => {
      payments.get(id)!.amount_refunded += amount;
      return { id: `rfnd_${++n}` };
    }),
  };
  /** The user pays in the checkout window; returns what the window hands the browser. */
  const pay = (orderId: string, amount: number, status: RazorpayPayment['status'] = 'captured') => {
    const id = `pay_${++n}`;
    payments.set(id, { id, order_id: orderId, status, amount, amount_refunded: 0 });
    const signature = createHmac('sha256', 'fake-razorpay-secret').update(`${orderId}|${id}`).digest('hex');
    return { razorpay_order_id: orderId, razorpay_payment_id: id, razorpay_signature: signature };
  };
  return { ...spies, pay, payments };
}

describe('paid tickets', () => {
  let organizer: TestAccount;
  let user: TestAccount;
  let other: TestAccount;
  let eventId: string;
  let gateway: ReturnType<typeof fakeRazorpay>;

  const eventBody = (extra: object = {}) => ({
    title: 'Jazz Night',
    category: 'music',
    startsAt: inDays(3),
    endsAt: inDays(3.1),
    lat: 23.1815,
    lng: 79.9864,
    capacity: 2,
    price: 250,
    ...extra,
  });

  beforeEach(async () => {
    gateway = fakeRazorpay();
    organizer = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user');
    other = await registerAs(app, 'user');
    eventId = (await organizer.agent.post('/api/events').send(eventBody())).body.event.id;
  });
  afterEach(() => vi.restoreAllMocks());

  const checkout = (who: TestAccount) => who.agent.post(`/api/events/${eventId}/checkout`);
  const confirm = (who: TestAccount, proof: object) =>
    who.agent.post(`/api/events/${eventId}/checkout/confirm`).send(proof);
  const seatsTaken = async () => (await Event.findById(eventId))!.seatsBooked;
  const expireHolds = () => Booking.updateMany({ status: 'pending' }, { holdExpiresAt: new Date(Date.now() - 1000) });
  async function buy(who: TestAccount) {
    const { orderId, amount } = (await checkout(who)).body.checkout;
    const proof = gateway.pay(orderId, amount);
    expect((await confirm(who, proof)).status).toBe(200);
    return proof;
  }

  it('saves the price and refuses bad ones; the default is free', async () => {
    expect((await request(app).get(`/api/events/${eventId}`)).body.event.price).toBe(250);
    for (const price of [-1, 1.5, 100_001]) {
      expect((await organizer.agent.post('/api/events').send(eventBody({ price }))).status).toBe(400);
    }
    const free = await organizer.agent.post('/api/events').send(eventBody({ price: undefined }));
    expect(free.body.event.price).toBe(0);
    expect((await user.agent.post(`/api/events/${free.body.event.id}/checkout`)).status).toBe(400);
  });

  it('will not book a paid event without paying', async () => {
    const res = await user.agent.post(`/api/events/${eventId}/bookings`);
    expect(res.status).toBe(400);
    expect(await seatsTaken()).toBe(0);
  });

  it('holds a seat, returns the same order again, and books once paid', async () => {
    const first = await checkout(user);
    expect(first.status).toBe(201);
    expect(first.body.checkout).toMatchObject({ amount: 25_000, currency: 'INR', keyId: 'rzp_test_fake' });
    expect((await checkout(user)).body.checkout.orderId).toBe(first.body.checkout.orderId);
    expect(await seatsTaken()).toBe(1);
    // Not a booking until it is paid for.
    expect((await user.agent.get('/api/bookings/me')).body.bookings).toHaveLength(0);

    const proof = gateway.pay(first.body.checkout.orderId, 25_000, 'authorized');
    expect((await confirm(user, proof)).body.booking).toMatchObject({ status: 'active', amountPaid: 250 });
    expect((await confirm(user, proof)).status).toBe(200);
    expect(gateway.capture).toHaveBeenCalledTimes(1);
    expect(await seatsTaken()).toBe(1);
    expect((await checkout(user)).status).toBe(409);
  });

  it('lists a seat held for payment only to its buyer, until it expires', async () => {
    await checkout(user);
    const holds = async (who: TestAccount) => (await who.agent.get('/api/bookings/me')).body.holds;

    expect(await holds(user)).toEqual([{ eventId, amountPaid: 250 }]);
    expect(await holds(other)).toEqual([]);
    await expireHolds();
    expect(await holds(user)).toEqual([]);
  });

  it('rejects a forged signature, a wrong amount and another user', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    const good = gateway.pay(orderId, 25_000);

    expect((await confirm(user, { ...good, razorpay_signature: 'a'.repeat(64) })).status).toBe(400);
    expect((await confirm(user, { ...good, razorpay_payment_id: '../../orders' })).status).toBe(400);
    expect((await confirm(other, good)).status).toBe(404);
    expect((await confirm(user, gateway.pay(orderId, 100))).status).toBe(400);
    expect((await Booking.findOne())!.status).toBe('pending');
  });

  it('counts unpaid holds against capacity', async () => {
    const third = await registerAs(app, 'user');
    const results = await Promise.all([checkout(user), checkout(other), checkout(third)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 201, 409]);
    expect(await seatsTaken()).toBe(2);
  });

  it('releases an unpaid hold that expired or was abandoned', async () => {
    await checkout(user);
    await checkout(other);
    expect((await other.agent.delete(`/api/events/${eventId}/checkout`)).body).toEqual({ booked: false });
    expect(await seatsTaken()).toBe(1);

    await expireHolds();
    await sweepPayments();
    await sweepPayments();
    expect(await seatsTaken()).toBe(0);
  });

  it('confirms an expired hold that was in fact paid', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    gateway.pay(orderId, 25_000);
    await expireHolds();
    await sweepPayments();

    expect((await Booking.findOne())!.status).toBe('active');
    expect(await seatsTaken()).toBe(1);
  });

  it('keeps the hold when the provider cannot be asked', async () => {
    await checkout(user);
    await expireHolds();
    gateway.orderPayments.mockRejectedValueOnce(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await sweepPayments();
    // The same sweep's late-payment pass must not touch a hold that is still pending.
    expect((await Booking.findOne())!.status).toBe('pending');
    expect(await seatsTaken()).toBe(1);
  });

  it('books a late payment if a seat is left, and refunds it if not', async () => {
    const mine = (await checkout(user)).body.checkout;
    const theirs = (await checkout(other)).body.checkout;
    await expireHolds();
    await sweepPayments();

    expect((await confirm(user, gateway.pay(mine.orderId, 25_000))).status).toBe(200);

    // The event fills up before the other payment arrives.
    await Event.updateOne({ _id: eventId }, { seatsBooked: 2 });
    const late = gateway.pay(theirs.orderId, 25_000);
    expect((await confirm(other, late)).status).toBe(409);
    expect((await confirm(other, late)).status).toBe(409);
    expect(gateway.refund).toHaveBeenCalledTimes(1);
    expect(await seatsTaken()).toBe(2);
  });

  it('will not let an old order buy at an old price', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    await user.agent.delete(`/api/events/${eventId}/checkout`);
    await organizer.agent.patch(`/api/events/${eventId}`).send({ price: 500 });

    expect((await confirm(user, gateway.pay(orderId, 25_000))).status).toBe(409);
    expect(gateway.refund).toHaveBeenCalledTimes(1);
    expect(await seatsTaken()).toBe(0);
  });

  it('copes with losing the capture race to a sweep', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    const proof = gateway.pay(orderId, 25_000, 'authorized');
    gateway.capture.mockImplementationOnce(async (id) => {
      gateway.payments.get(id)!.status = 'captured';
      throw new Error('already captured');
    });
    expect((await confirm(user, proof)).status).toBe(200);
  });

  it('limits how often one account can start a checkout', async () => {
    for (let i = 0; i < 20; i += 1) expect((await checkout(user)).status).toBe(201);
    expect((await checkout(user)).status).toBe(429);
    expect((await checkout(other)).status).toBe(201);
  });

  it('finds a late payment even if the browser never reports it', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    await expireHolds();
    await sweepPayments();
    gateway.pay(orderId, 25_000);
    await sweepPayments();

    expect((await Booking.findOne())!.status).toBe('active');
    expect(await seatsTaken()).toBe(1);
  });

  it('refunds a cancelled ticket exactly once', async () => {
    await buy(user);
    const url = `/api/events/${eventId}/bookings/me`;
    const results = await Promise.all([user.agent.delete(url), user.agent.delete(url)]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
    await sweepPayments();
    expect(gateway.refund).toHaveBeenCalledTimes(1);
    expect(gateway.refund.mock.calls[0]![1]).toBe(25_000);
    expect(await seatsTaken()).toBe(0);
    const mine = (await user.agent.get('/api/bookings/me')).body;
    expect(mine.refunds).toMatchObject([{ eventTitle: 'Jazz Night', amountPaid: 250, refundStatus: 'refunded' }]);
  });

  it('retries a failed refund without paying it twice', async () => {
    await buy(user);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    // The refund goes through at the provider, but the answer is lost.
    gateway.refund.mockImplementationOnce(async (id, amount) => {
      gateway.payments.get(id)!.amount_refunded += amount;
      throw new Error('timeout');
    });
    const res = await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    expect(res.body.refundStatus).toBe('pending');

    await Booking.updateMany({}, { refundLockedUntil: new Date(0) });
    await sweepPayments();
    expect((await Booking.findOne())!.refundStatus).toBe('refunded');
    expect(gateway.refund).toHaveBeenCalledTimes(1);
  });

  it('refunds buyers and keeps their records when the event is deleted', async () => {
    await buy(user);
    await checkout(other);
    expect((await organizer.agent.delete(`/api/events/${eventId}`)).status).toBe(204);

    expect(gateway.refund).toHaveBeenCalledTimes(1);
    const mine = (await user.agent.get('/api/bookings/me')).body;
    expect(mine.bookings).toHaveLength(0);
    expect(mine.refunds).toMatchObject([{ eventTitle: 'Jazz Night', refundStatus: 'refunded' }]);
  });

  it('never offers an order that was already paid', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    gateway.pay(orderId, 25_000);

    expect((await checkout(user)).status).toBe(409);
    expect((await Booking.findOne())!.status).toBe('active');
    expect(await seatsTaken()).toBe(1);
  });

  it('gives the last seat once when confirmation and a sweep see a late payment together', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    await expireHolds();
    await sweepPayments();
    await Event.updateOne({ _id: eventId }, { seatsBooked: 1 });
    const proof = gateway.pay(orderId, 25_000);

    const [res] = await Promise.all([confirm(user, proof), sweepPayments()]);

    expect(res.status).toBe(200);
    expect(gateway.refund).not.toHaveBeenCalled();
    expect(await seatsTaken()).toBe(2);
  });

  it('still checks a released hold once after a long outage', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    await expireHolds();
    await sweepPayments();
    await Booking.updateMany({}, { holdExpiresAt: new Date(Date.now() - 3 * 3600_000) });
    gateway.pay(orderId, 25_000);
    await sweepPayments();

    expect((await Booking.findOne())!.status).toBe('active');
  });

  it('frees the seat if the order cannot be created, so a retry works', async () => {
    gateway.createOrder.mockRejectedValueOnce(new Error('provider down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await checkout(user)).status).toBe(500);
    expect(await seatsTaken()).toBe(0);
    expect((await checkout(user)).status).toBe(201);
  });

  it('finishes a refund later when deleting an event could not', async () => {
    await buy(user);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    gateway.refund.mockRejectedValueOnce(new Error('provider down'));
    expect((await organizer.agent.delete(`/api/events/${eventId}`)).status).toBe(204);
    expect((await Booking.findOne())!.refundStatus).toBe('pending');

    await Booking.updateMany({}, { refundLockedUntil: new Date(0) });
    await sweepPayments();
    expect((await Booking.findOne())!.refundStatus).toBe('refunded');
  });

  it('refunds money that arrives after the event was deleted', async () => {
    const { orderId } = (await checkout(user)).body.checkout;
    await organizer.agent.delete(`/api/events/${eventId}`);
    gateway.pay(orderId, 25_000);
    await sweepPayments();

    expect(gateway.refund).toHaveBeenCalledTimes(1);
    expect((await Booking.findOne())!.refundStatus).toBe('refunded');
  });

  it('says payments are not set up when there are no keys', async () => {
    vi.spyOn(razorpay, 'isConfigured').mockReturnValue(false);
    expect((await checkout(user)).status).toBe(503);
    expect(await seatsTaken()).toBe(0);
  });
});

describe('outside simulated mode', () => {
  it('has no route for pretending to pay', async () => {
    const user = await registerAs(app, 'user');
    const res = await user.agent.post('/api/events/6566f0f0f0f0f0f0f0f0f0f0/checkout/simulate');
    expect(res.status).toBe(404);
  });
});

describe('bookings left over from simulated mode', () => {
  it('releases a pretend hold and starts a real checkout in its place', async () => {
    fakeRazorpay();
    const organizer = await registerAs(app, 'organizer');
    const user = await registerAs(app, 'user');
    const { body } = await organizer.agent.post('/api/events').send({
      title: 'Jazz Night',
      category: 'music',
      startsAt: inDays(3),
      endsAt: inDays(3.1),
      lat: 23.1815,
      lng: 79.9864,
      capacity: 1,
      price: 250,
    });
    const url = `/api/events/${body.event.id}/checkout`;
    await user.agent.post(url);
    await Booking.updateOne({ status: 'pending' }, { orderId: 'order_sim_old' });

    const again = await user.agent.post(url);
    expect(again.status).toBe(201);
    expect(again.body.checkout.orderId).not.toContain('_sim_');
    expect((await Event.findById(body.event.id))!.seatsBooked).toBe(1);
    expect(await Booking.countDocuments({ status: 'pending' })).toBe(1);
    vi.restoreAllMocks();
  });
});
