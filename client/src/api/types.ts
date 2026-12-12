export type Role = 'user' | 'organizer';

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

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface EventItem {
  id: string;
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  lat: number;
  lng: number;
  address: string;
  capacity: number;
  seatsBooked: number;
  seatsLeft: number;
  distanceKm?: number;
  /** The first one is the cover. */
  photoIds?: string[];
  organizer: { id?: string; _id?: string; name?: string } | string;
}

export interface EventsPage {
  events: EventItem[];
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface EventSearch {
  lat: number;
  lng: number;
  radiusKm?: number;
  category?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface EventInput {
  title: string;
  description: string;
  category: string;
  startsAt: string;
  endsAt: string;
  lat: number;
  lng: number;
  address: string;
  capacity: number;
}

export interface Booking {
  id: string;
  event: string | EventItem;
  user: string | { id?: string; _id?: string; name?: string; email?: string };
  status: 'active' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
}

/** A booking from GET /bookings/me, where `event` is populated. */
export interface MyBooking extends Omit<Booking, 'event'> {
  event: EventItem;
}

/** A booking from GET /events/:id/bookings, where `user` is populated. */
export interface Attendee extends Omit<Booking, 'user'> {
  user: { id?: string; _id?: string; name: string; email: string };
}

/** A public question or comment on an event. */
export interface EventMessage {
  id: string;
  text: string;
  createdAt: string;
  author: { id: string; name: string };
  fromOrganizer: boolean;
}

export interface SeatsResult {
  seatsLeft: number;
}
