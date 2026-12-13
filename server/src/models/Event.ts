import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

export const CATEGORIES = [
  'music',
  'sports',
  'food',
  'arts',
  'dance',
  'books',
  'community',
  'education',
  'market',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], required: true, default: 'Point' },
    // GeoJSON order: [longitude, latitude]
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: (v: number[]) =>
          v.length === 2 && v[0]! >= -180 && v[0]! <= 180 && v[1]! >= -90 && v[1]! <= 90,
        message: 'coordinates must be [lng, lat]',
      },
    },
  },
  { _id: false },
);

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', maxlength: 2000 },
    category: { type: String, enum: CATEGORIES, required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    location: { type: pointSchema, required: true },
    address: { type: String, default: '', trim: true, maxlength: 300 },
    capacity: { type: Number, required: true, min: 1, validate: Number.isInteger },
    seatsBooked: { type: Number, required: true, default: 0, min: 0, validate: Number.isInteger },
    // Ticket price in whole rupees; 0 is free.
    price: { type: Number, required: true, default: 0, min: 0, max: 100_000, validate: Number.isInteger },
    organizer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Ids of this event's EventPhoto documents; the first one is the cover.
    photoIds: { type: [{ type: Schema.Types.ObjectId, ref: 'EventPhoto' }], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = String(ret._id);
        ret.seatsLeft = Math.max(0, (ret.capacity as number) - (ret.seatsBooked as number));
        const loc = ret.location as { coordinates?: [number, number] } | undefined;
        if (loc?.coordinates) {
          ret.lng = loc.coordinates[0];
          ret.lat = loc.coordinates[1];
        }
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  },
);

eventSchema.pre('validate', function (next) {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'endsAt must be after startsAt');
  }
  next();
});

// Location first (the search is always "near here"), so category and date narrow it inside the index.
eventSchema.index({ location: '2dsphere', category: 1, startsAt: 1 });
eventSchema.index({ category: 1, startsAt: 1 });

export type EventAttrs = InferSchemaType<typeof eventSchema>;
export type EventDoc = HydratedDocument<EventAttrs>;
export const Event = model('Event', eventSchema);
