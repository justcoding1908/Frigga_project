import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import { Event } from '../models/Event';
import { Message, MESSAGE_PAGE_SIZE } from '../models/Message';
import type { IdParams } from '../schemas/common';
import type { CreateMessageBody, MessageParams } from '../schemas/message';
import { forbidden, notFound } from '../utils/HttpError';

interface StoredMessage {
  _id: Types.ObjectId;
  text: string;
  createdAt: Date;
  author: unknown;
}

async function findEvent(id: string) {
  const event = await Event.findById(id).select('organizer');
  if (!event) throw notFound('Event not found');
  return event;
}

// Only the author's name is public: never their email or role.
function toPublic(message: StoredMessage, organizerId: string) {
  const author = message.author as { _id: Types.ObjectId; name: string };
  return {
    id: String(message._id),
    text: message.text,
    createdAt: message.createdAt,
    author: { id: String(author._id), name: author.name },
    fromOrganizer: String(author._id) === organizerId,
  };
}

/** GET /events/:id/messages — public; the latest messages, oldest first. */
export async function listMessages(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  const event = await findEvent(id);
  const latest = await Message.find({ event: event._id })
    .sort({ createdAt: -1, _id: -1 })
    .limit(MESSAGE_PAGE_SIZE)
    .populate('author', 'name');
  const organizerId = String(event.organizer);
  res.json({
    messages: latest
      .filter((m) => m.author !== null)
      .reverse()
      .map((m) => toPublic(m, organizerId)),
  });
}

/** POST /events/:id/messages */
export async function createMessage(req: Request, res: Response) {
  const { id } = req.valid!.params as IdParams;
  const { text } = req.valid!.body as CreateMessageBody;
  const event = await findEvent(id);
  const created = await Message.create({ event: event._id, author: req.user!.id, text });
  await created.populate('author', 'name');
  res.status(201).json({ message: toPublic(created, String(event.organizer)) });
}

/** DELETE /events/:id/messages/:messageId — the author, or the event's organizer. */
export async function deleteMessage(req: Request, res: Response) {
  const { id, messageId } = req.valid!.params as MessageParams;
  const event = await findEvent(id);
  const message = await Message.findOne({ _id: messageId, event: event._id });
  if (!message) throw notFound('Message not found');

  const userId = req.user!.id;
  if (String(message.author) !== userId && String(event.organizer) !== userId) {
    throw forbidden('You can only delete your own messages');
  }
  await Message.deleteOne({ _id: message._id });
  res.status(204).end();
}
