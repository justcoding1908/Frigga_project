import { z } from 'zod';
import { MAX_MESSAGE_LENGTH } from '../models/Message';
import { objectId } from './common';

export const createMessageBody = z
  .object({ text: z.string().trim().min(1, 'Write a message first').max(MAX_MESSAGE_LENGTH) })
  .strict();
export type CreateMessageBody = z.infer<typeof createMessageBody>;

export const messageParams = z.object({ id: objectId, messageId: objectId });
export type MessageParams = z.infer<typeof messageParams>;
