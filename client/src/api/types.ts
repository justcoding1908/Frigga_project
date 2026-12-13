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
  /** Whole rupees; 0 or absent is free. */
  price?: number;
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
  price: number;
}

/** What the payment window needs. `amount` is in paise. */
export interface Checkout {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  /** How long the seat is still held. */
  expiresInSeconds: number;
  /** The server is using pretend payments. */
  simulated?: boolean;
}

export interface PaymentProof {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

/** A seat held for the signed-in user while they pay. */
export interface Hold {
  eventId: string;
  amountPaid: number;
}

export interface Refund {
  id: string;
  eventTitle: string;
  amountPaid: number;
  refundStatus: 'pending' | 'refunded';
  cancelledAt: string | null;
}

export interface Booking {
  checkedInAt?: string | null;
  amountPaid?: number;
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
