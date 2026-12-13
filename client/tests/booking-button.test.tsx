import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../src/api/bookings';
import type { EventItem, MyBooking } from '../src/api/types';
import { BookingButton } from '../src/components/BookingButton';
import { makeUser, renderWithProviders } from './test-utils';

const future = new Date(Date.now() + 7 * 864e5).toISOString();
const past = new Date(Date.now() - 864e5).toISOString();

function makeEvent(overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: 'e1',
    title: 'Jazz night',
    description: '',
    category: 'music',
    startsAt: future,
    endsAt: future,
    lat: 0,
    lng: 0,
    address: '',
    capacity: 10,
    seatsBooked: 4,
    seatsLeft: 6,
    organizer: { id: 'org1', name: 'Maya' },
    ...overrides,
  };
}

function booking(event: EventItem): MyBooking {
  return { id: 'b1', event, user: 'u1', status: 'active', createdAt: past, cancelledAt: null };
}

function conflict(message: string) {
  return new AxiosError('Conflict', '409', undefined, undefined, {
    status: 409,
    data: { error: message },
  } as AxiosResponse);
}

beforeEach(() => {
  vi.spyOn(bookingsApi, 'listHolds').mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

describe('BookingButton', () => {
  it('signed out: "Log in to book" links to login and back', () => {
    renderWithProviders(<BookingButton event={makeEvent()} />, { route: '/events/e1' });
    expect(screen.getByRole('link', { name: 'Log in to book' })).toHaveAttribute('href', '/login?next=%2Fevents%2Fe1');
  });

  it('organizer of the event sees Edit and Attendees', () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    renderWithProviders(<BookingButton event={makeEvent()} />, { user: makeUser({ id: 'org1', role: 'organizer' }) });
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/organizer/events/e1/edit');
    expect(screen.getByRole('link', { name: 'Attendees' })).toHaveAttribute('href', '/organizer/events/e1/attendees');
  });

  it('shows "Book a Seat" when there is room and no booking', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    renderWithProviders(<BookingButton event={makeEvent()} />, { user: makeUser() });
    expect(await screen.findByRole('button', { name: 'Book a Seat' })).toBeEnabled();
  });

  it('shows a disabled "No seats left" when full', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    renderWithProviders(<BookingButton event={makeEvent({ seatsLeft: 0, seatsBooked: 10 })} />, { user: makeUser() });
    expect(await screen.findByRole('button', { name: 'No seats left' })).toBeDisabled();
  });

  it('a held last seat can still be paid for or released', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    vi.spyOn(bookingsApi, 'listHolds').mockResolvedValue([{ eventId: 'e1', amountPaid: 250 }]);
    const release = vi.spyOn(bookingsApi, 'abandonCheckout').mockResolvedValue();
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={makeEvent({ seatsLeft: 0, price: 250 })} />, { user: makeUser() });

    expect(await screen.findByRole('button', { name: 'Complete payment · ₹250' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'No seats left' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Release seat' }));
    expect(release).toHaveBeenCalledWith('e1');
  });

  it('shows a disabled "This event has started" for past events', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    renderWithProviders(<BookingButton event={makeEvent({ startsAt: past })} />, { user: makeUser() });
    expect(await screen.findByRole('button', { name: 'This event has started' })).toBeDisabled();
  });

  it('shows "Cancel Booking" when already booked', async () => {
    const event = makeEvent();
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([booking(event)]);
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });
    expect(await screen.findByRole('button', { name: 'Cancel Booking' })).toBeInTheDocument();
  });

  it('Book calls the API and switches to Cancel Booking; Cancel switches back', async () => {
    const event = makeEvent();
    let bookings: MyBooking[] = [];
    vi.spyOn(bookingsApi, 'listMyBookings').mockImplementation(async () => bookings);
    const book = vi.spyOn(bookingsApi, 'bookSeat').mockImplementation(async () => {
      bookings = [booking(event)];
      return { seatsLeft: 5 };
    });
    const cancel = vi.spyOn(bookingsApi, 'cancelBooking').mockImplementation(async () => {
      bookings = [];
      return { seatsLeft: 6 };
    });
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={event} />, { user: makeUser() });

    await user.click(await screen.findByRole('button', { name: 'Book a Seat' }));
    expect(book).toHaveBeenCalledWith('e1');
    await user.click(await screen.findByRole('button', { name: 'Cancel Booking' }));
    expect(cancel).toHaveBeenCalledWith('e1');
    expect(await screen.findByRole('button', { name: 'Book a Seat' })).toBeInTheDocument();
  });

  it('a 409 "No seats left" is shown inline', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([]);
    vi.spyOn(bookingsApi, 'bookSeat').mockRejectedValue(conflict('No seats left'));
    const user = userEvent.setup();
    renderWithProviders(<BookingButton event={makeEvent()} />, { user: makeUser() });
    await user.click(await screen.findByRole('button', { name: 'Book a Seat' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No seats left'));
  });
});
