import { api } from './client';
import type { Attendee, Checkout, Hold, MyBooking, PaymentProof, Refund, SeatsResult } from './types';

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

export async function listRefunds(): Promise<Refund[]> {
  const res = await api.get<{ refunds: Refund[] }>('/bookings/me');
  return res.data.refunds;
}

export async function listHolds(): Promise<Hold[]> {
  const res = await api.get<{ holds: Hold[] }>('/bookings/me');
  return res.data.holds;
}

export async function startCheckout(eventId: string): Promise<Checkout> {
  const res = await api.post<{ checkout: Checkout }>(`/events/${eventId}/checkout`);
  return res.data.checkout;
}

export async function confirmCheckout(eventId: string, proof: PaymentProof): Promise<SeatsResult> {
  const res = await api.post<SeatsResult>(`/events/${eventId}/checkout/confirm`, proof);
  return res.data;
}

/** Simulated mode only: stands in for paying, and returns the proof a real payment would. */
export async function simulatePayment(eventId: string): Promise<PaymentProof> {
  const res = await api.post<{ proof: PaymentProof }>(`/events/${eventId}/checkout/simulate`);
  return res.data.proof;
}

export async function abandonCheckout(eventId: string): Promise<void> {
  await api.delete(`/events/${eventId}/checkout`);
}

export async function listAttendees(eventId: string): Promise<Attendee[]> {
  const res = await api.get<{ bookings: Attendee[] }>(`/events/${eventId}/bookings`);
  return res.data.bookings;
}
