import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env';
import { SimulatedPayment } from '../models/SimulatedPayment';
import { HttpError } from '../utils/HttpError';
import { isDuplicateKey } from '../utils/mongo';
import type { Gateway, RazorpayPayment } from './razorpay';

const newId = (prefix: string) => `${prefix}_sim_${randomBytes(9).toString('hex')}`;
const sign = (orderId: string, paymentId: string) =>
  createHmac('sha256', `simulated-payments:${env.JWT_SECRET}`).update(`${orderId}|${paymentId}`).digest('hex');

function toPayment(doc: {
  paymentId: string;
  orderId: string;
  amount: number;
  amountRefunded: number;
}): RazorpayPayment {
  return {
    id: doc.paymentId,
    order_id: doc.orderId,
    status: doc.amountRefunded >= doc.amount ? 'refunded' : 'captured',
    amount: doc.amount,
    amount_refunded: doc.amountRefunded,
  };
}

async function find(paymentId: string) {
  const doc = await SimulatedPayment.findOne({ paymentId });
  if (!doc) throw new HttpError(502, 'The payment provider refused the request');
  return doc;
}

/** Behaves like Razorpay as far as NearBuzz can tell, without an account or any money. */
export const simulatedGateway: Gateway = {
  isConfigured: () => true,
  keyId: () => 'simulated',
  createOrder: async () => ({ id: newId('order') }),
  orderPayments: async (orderId) => (await SimulatedPayment.find({ orderId })).map(toPayment),
  fetchPayment: async (paymentId) => toPayment(await find(paymentId)),
  // Payments are captured as soon as they are made.
  capture: async (paymentId) => toPayment(await find(paymentId)),
  refund: async (paymentId, amount) => {
    await SimulatedPayment.updateOne({ paymentId }, { $inc: { amountRefunded: amount } });
    return { id: newId('rfnd') };
  },
  verifySignature(orderId, paymentId, signature) {
    const a = Buffer.from(sign(orderId, paymentId));
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  },
};

/** What Razorpay's window does when the buyer pays: takes the money and returns signed proof. */
export async function paySimulatedOrder(orderId: string, amount: number) {
  try {
    await SimulatedPayment.create({ paymentId: newId('pay'), orderId, amount });
  } catch (err) {
    // Already paid: hand back proof of that payment.
    if (!isDuplicateKey(err)) throw err;
  }
  const { paymentId } = (await SimulatedPayment.findOne({ orderId }))!;
  return { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sign(orderId, paymentId) };
}
