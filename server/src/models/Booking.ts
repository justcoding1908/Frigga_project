import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/** "pending" holds a seat while the user pays. */
export const BOOKING_STATUSES = ['pending', 'active', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const REFUND_STATUSES = ['none', 'pending', 'refunded'] as const;

export const HOLD_MINUTES = 10;
/** How long after a released hold expired we still look for a late payment. */
export const LATE_PAYMENT_WINDOW_MINUTES = 60;

const bookingSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true, default: 'active' },
    cancelledAt: { type: Date, default: null },
    // Set when the ticket is scanned at the door.
    checkedInAt: { type: Date, default: null },
    // Payment fields: only set for paid events. amountPaid is in whole rupees.
    amountPaid: { type: Number, default: 0, min: 0 },
    eventTitle: { type: String },
    holdExpiresAt: { type: Date },
    orderId: { type: String },
    paymentId: { type: String },
    refundStatus: { type: String, enum: REFUND_STATUSES, default: 'none' },
    refundLockedUntil: { type: Date },
    // Set once a released hold no longer needs checking for a late payment.
    lateCheckDone: { type: Boolean },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
        delete ret.refundLockedUntil;
        delete ret.lateCheckDone;
        return ret;
      },
    },
  },
);

// One active booking per user per event; cancelled ones don't block rebooking.
bookingSchema.index(
  { event: 1, user: 1 },
  { unique: true, partialFilterExpression: { status: 'active' }, name: 'one_active_booking_per_user' },
);
// Likewise one unpaid hold. The key order differs so MongoDB accepts it beside the index above.
bookingSchema.index(
  { user: 1, event: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending_booking_per_user' },
);
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ event: 1, status: 1 });
bookingSchema.index({ status: 1, holdExpiresAt: 1 });
bookingSchema.index({ refundStatus: 1 });

export type BookingAttrs = InferSchemaType<typeof bookingSchema>;
export type BookingDoc = HydratedDocument<BookingAttrs>;
export const Booking = model('Booking', bookingSchema);
