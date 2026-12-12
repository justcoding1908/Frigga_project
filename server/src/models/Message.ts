import { Schema, model } from 'mongoose';

export const MAX_MESSAGE_LENGTH = 500;
export const MESSAGE_PAGE_SIZE = 100;

/** A public question or comment on an event. */
const messageSchema = new Schema(
  {
    event: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true, maxlength: MAX_MESSAGE_LENGTH },
  },
  { timestamps: true },
);

messageSchema.index({ event: 1, createdAt: -1 });

export const Message = model('Message', messageSchema);
