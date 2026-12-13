import { createHmac, timingSafeEqual } from 'node:crypto';
import { env, isSimulatedPayments } from '../config/env';
import { HttpError } from '../utils/HttpError';
import { simulatedGateway } from './simulatedGateway';
import { logger } from '../utils/logger';

const API = 'https://api.razorpay.com/v1';
const TIMEOUT_MS = 15_000;

export interface RazorpayPayment {
  id: string;
  order_id: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  /** Paise. */
  amount: number;
  amount_refunded: number;
}

async function call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) throw new HttpError(502, 'Could not reach the payment provider');
  const auth = Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64');
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new HttpError(502, 'Could not reach the payment provider');
  }
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { error?: { description?: string } } | null;
    // The provider's message is for our logs only: it can describe the account.
    logger.error(`Razorpay ${method} ${path} failed: ${res.status} ${detail?.error?.description ?? ''}`);
    throw new HttpError(502, 'The payment provider refused the request');
  }
  return (await res.json()) as T;
}

const liveGateway = {
  isConfigured: () => !!env.RAZORPAY_KEY_ID && !!env.RAZORPAY_KEY_SECRET,
  keyId: () => env.RAZORPAY_KEY_ID ?? '',

  createOrder: (amount: number, receipt: string) =>
    call<{ id: string }>('POST', '/orders', { amount, currency: 'INR', receipt }),

  orderPayments: async (orderId: string) =>
    (await call<{ items: RazorpayPayment[] }>('GET', `/orders/${encodeURIComponent(orderId)}/payments`)).items,

  fetchPayment: (paymentId: string) => call<RazorpayPayment>('GET', `/payments/${encodeURIComponent(paymentId)}`),

  capture: (paymentId: string, amount: number) =>
    call<RazorpayPayment>('POST', `/payments/${encodeURIComponent(paymentId)}/capture`, { amount, currency: 'INR' }),

  refund: (paymentId: string, amount: number) =>
    call<{ id: string }>('POST', `/payments/${encodeURIComponent(paymentId)}/refund`, { amount }),

  /** Checkout signs "order_id|payment_id" with our secret, so only Razorpay can produce it. */
  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    if (!env.RAZORPAY_KEY_SECRET) return false;
    const expected = createHmac('sha256', env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  },
};

export type Gateway = typeof liveGateway;

const isSimulatedId = (id: string) => id.includes('_sim_');
const gatewayFor = (id: string) => (isSimulatedId(id) ? simulatedGateway : liveGateway);
const active = isSimulatedPayments ? simulatedGateway : liveGateway;

/**
 * The few Razorpay calls NearBuzz needs, or the pretend version of them. An object, so tests can
 * replace the network ones.
 *
 * New orders come from the configured mode. Calls about an existing order or payment go to
 * whichever gateway made it, so changing PAYMENTS_MODE doesn't strand or lose old bookings.
 */
export const razorpay = {
  isConfigured: () => active.isConfigured(),
  keyId: () => active.keyId(),
  createOrder: (amount: number, receipt: string) => active.createOrder(amount, receipt),
  // Only the configured mode's signatures count, so pretend proof is worthless outside it.
  verifySignature: (orderId: string, paymentId: string, signature: string) =>
    active.verifySignature(orderId, paymentId, signature),
  /** False for an order left over from the other mode: it can't be paid any more. */
  ownsOrder: (orderId: string) => isSimulatedId(orderId) === isSimulatedPayments,
  // Outside simulated mode a pretend payment is not money, so it never confirms a booking.
  orderPayments: async (orderId: string): Promise<RazorpayPayment[]> =>
    isSimulatedId(orderId) && !isSimulatedPayments ? [] : gatewayFor(orderId).orderPayments(orderId),
  fetchPayment: (paymentId: string) => gatewayFor(paymentId).fetchPayment(paymentId),
  capture: (paymentId: string, amount: number) => gatewayFor(paymentId).capture(paymentId, amount),
  refund: (paymentId: string, amount: number) => gatewayFor(paymentId).refund(paymentId, amount),
};
