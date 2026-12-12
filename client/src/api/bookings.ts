import { api } from './client';
import type { Attendee, MyBooking, SeatsResult } from './types';

export async function bookSeat(eventId: string): Promise<SeatsResult> {
  const res = await api.post<SeatsResult>(`/events/${eventId}/bookings`);
  return res.data;
}

export async function cancelBooking(eventId: string): Promise<SeatsResult> {
  const res = await api.delete<SeatsResult>(`/events/${eventId}/bookings/me`);
  return res.data;
}

export async function listMyBookings(): Promise<MyBooking[]> {
  const res = await api.get<{ bookings: MyBooking[] }>('/bookings/me');
  return res.data.bookings;
}

export async function listAttendees(eventId: string): Promise<Attendee[]> {
  const res = await api.get<{ bookings: Attendee[] }>(`/events/${eventId}/bookings`);
  return res.data.bookings;
}
