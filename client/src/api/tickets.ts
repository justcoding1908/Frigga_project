import { api } from './client';

export interface Ticket {
  code: string;
  checkedInAt: string | null;
}

export interface CheckInStats {
  title: string;
  arrived: number;
  total: number;
}

export interface Admitted {
  name: string;
  arrived: number;
  total: number;
}

export async function getTicket(eventId: string): Promise<Ticket> {
  const res = await api.get<{ ticket: Ticket }>(`/events/${eventId}/ticket`);
  return res.data.ticket;
}

export async function getCheckIns(eventId: string): Promise<CheckInStats> {
  const res = await api.get<CheckInStats>(`/events/${eventId}/checkin`);
  return res.data;
}

export async function checkIn(eventId: string, code: string): Promise<Admitted> {
  const res = await api.post<Admitted>(`/events/${eventId}/checkin`, { code });
  return res.data;
}
