import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { Booking } from '../src/models/Booking';
import { Event } from '../src/models/Event';
import { SimulatedPayment } from '../src/models/SimulatedPayment';
import { inDays, registerAs, type TestAccount } from './helpers';

// Read when the app is imported, so it has to be set before that.
vi.hoisted(() => {
  process.env.PAYMENTS_MODE = 'simulated';
});

const app = createApp();

describe('simulated payments', () => {
  let organizer: TestAccount;
  let user: TestAccount;
  let eventId: string;

  beforeEach(async () => {
    organizer = await registerAs(app, 'organizer');
    user = await registerAs(app, 'user');
    const res = await organizer.agent.post('/api/events').send({
      title: 'Jazz Night',
      category: 'music',
      startsAt: inDays(3),
      endsAt: inDays(3.1),
      lat: 23.1815,
      lng: 79.9864,
      capacity: 2,
      price: 250,
    });
    eventId = res.body.event.id;
  });

  const url = (path = '') => `/api/events/${eventId}/checkout${path}`;
  const pay = (who: TestAccount) => who.agent.post(url('/simulate'));

  it('holds, pays, confirms and refunds on cancel', async () => {
    const { checkout } = (await user.agent.post(url())).body;
    expect(checkout).toMatchObject({ simulated: true, amount: 25_000 });

    const { proof } = (await pay(user)).body;
    expect((await pay(user)).body.proof).toEqual(proof);
    expect((await user.agent.post(url('/confirm')).send(proof)).body.booking).toMatchObject({ status: 'active' });

    const cancelled = await user.agent.delete(`/api/events/${eventId}/bookings/me`);
    expect(cancelled.body).toMatchObject({ refundStatus: 'refunded' });
    expect((await SimulatedPayment.findOne())!.amountRefunded).toBe(25_000);
    expect((await Event.findById(eventId))!.seatsBooked).toBe(0);
  });

  it('only pays for your own held seat, with a signature that cannot be made up', async () => {
    expect((await request(app).post(url('/simulate'))).status).toBe(401);
    expect((await pay(user)).status).toBe(409);
    await user.agent.post(url());
    const other = await registerAs(app, 'user');
    expect((await pay(other)).status).toBe(409);

    const { proof } = (await pay(user)).body;
    const forged = { ...proof, razorpay_signature: 'a'.repeat(64) };
    expect((await user.agent.post(url('/confirm')).send(forged)).status).toBe(400);
  });
});

describe('a real Razorpay order, after switching to simulated mode', () => {
  it('is not released while Razorpay cannot be asked about it', async () => {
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
    await Booking.updateOne({ status: 'pending' }, { orderId: 'order_real123' });
    const network = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    expect((await user.agent.post(url)).status).toBe(502);
    expect(network).toHaveBeenCalled();
    expect((await Booking.findOne())!.status).toBe('pending');
    network.mockRestore();
  });
});
