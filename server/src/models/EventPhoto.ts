import { Schema, model } from 'mongoose';

export const MAX_PHOTOS_PER_EVENT = 3;
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

// Kept apart from Event so event queries never load image bytes.
const eventPhotoSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const EventPhoto = model('EventPhoto', eventPhotoSchema);
