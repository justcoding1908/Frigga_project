import { api } from './client';
import type { EventMessage } from './types';

export async function listMessages(eventId: string): Promise<EventMessage[]> {
  const res = await api.get<{ messages: EventMessage[] }>(`/events/${eventId}/messages`);
  return res.data.messages;
}

export async function postMessage(eventId: string, text: string): Promise<EventMessage> {
  const res = await api.post<{ message: EventMessage }>(`/events/${eventId}/messages`, { text });
  return res.data.message;
}

export async function deleteMessage(eventId: string, messageId: string): Promise<void> {
  await api.delete(`/events/${eventId}/messages/${messageId}`);
}
