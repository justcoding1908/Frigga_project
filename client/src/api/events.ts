import { api } from './client';
import type { EventInput, EventItem, EventSearch, EventsPage } from './types';

export async function searchEvents(params: EventSearch): Promise<EventsPage> {
  const res = await api.get<EventsPage>('/events', { params });
  return res.data;
}

export async function getEvent(id: string): Promise<EventItem> {
  const res = await api.get<{ event: EventItem }>(`/events/${id}`);
  return res.data.event;
}

export async function listMyEvents(): Promise<EventItem[]> {
  const res = await api.get<{ events: EventItem[] }>('/events/mine');
  return res.data.events;
}

export async function createEvent(input: EventInput): Promise<EventItem> {
  const res = await api.post<{ event: EventItem }>('/events', input);
  return res.data.event;
}

export async function updateEvent(id: string, input: Partial<EventInput>): Promise<EventItem> {
  const res = await api.patch<{ event: EventItem }>(`/events/${id}`, input);
  return res.data.event;
}

export async function deleteEvent(id: string): Promise<void> {
  await api.delete(`/events/${id}`);
}

export function photoUrl(eventId: string, photoId: string): string {
  return `${api.defaults.baseURL}/events/${eventId}/photos/${photoId}`;
}

export async function uploadPhoto(eventId: string, file: File): Promise<void> {
  const body = new FormData();
  body.append('photo', file);
  await api.post(`/events/${eventId}/photos`, body);
}

export async function removePhoto(eventId: string, photoId: string): Promise<void> {
  await api.delete(`/events/${eventId}/photos/${photoId}`);
}
