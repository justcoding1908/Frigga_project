export type Role = 'user' | 'organizer';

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
  organizer: { id?: string; _id?: string; name?: string } | string;
}

export interface EventsPage {
  events: EventItem[];
  page: number;
  limit: number;
  hasMore: boolean;
}
