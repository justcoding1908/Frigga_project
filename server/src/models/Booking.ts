import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const BOOKING_STATUSES = ['active', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

const bookingSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true, default: 'active' },
    cancelledAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.__v;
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
bookingSchema.index({ user: 1, createdAt: -1 });
bookingSchema.index({ event: 1, status: 1 });

export type BookingAttrs = InferSchemaType<typeof bookingSchema>;
export type BookingDoc = HydratedDocument<BookingAttrs>;
export const Booking = model('Booking', bookingSchema);
