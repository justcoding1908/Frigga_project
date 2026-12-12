import { z } from 'zod';
import { objectId } from './common';

/** Params for /events/:id/bookings routes. */
export const eventBookingParams = z.object({ id: objectId });
export type EventBookingParams = z.infer<typeof eventBookingParams>;

// Razorpay ids go into request paths, so only their own alphabet is accepted.
const razorpayId = z.string().regex(/^[A-Za-z0-9_]{1,64}$/, 'Invalid id');

export const confirmCheckoutBody = z
  .object({
    razorpay_order_id: razorpayId,
    razorpay_payment_id: razorpayId,
    razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/, 'Invalid signature'),
  })
  .strict();
export type ConfirmCheckoutBody = z.infer<typeof confirmCheckoutBody>;
