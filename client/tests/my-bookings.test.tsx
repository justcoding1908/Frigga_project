import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../src/api/bookings';
import type { MyBooking } from '../src/api/types';
import { MyBookings } from '../src/pages/MyBookings';
import { makeUser, renderWithProviders } from './test-utils';

const day = 864e5;

function booking(id: string, title: string, offsetDays: number): MyBooking {
  const startsAt = new Date(Date.now() + offsetDays * day).toISOString();
  return {
    id,
    user: 'u1',
    status: 'active',
    createdAt: startsAt,
    cancelledAt: null,
    event: {
      id: `event-${id}`,
      title,
      description: '',
      category: 'music',
      startsAt,
      endsAt: startsAt,
      lat: 0,
      lng: 0,
      address: '',
      capacity: 10,
      seatsBooked: 1,
      seatsLeft: 9,
      organizer: 'org1',
    },
  };
}

beforeEach(() => {
  vi.spyOn(bookingsApi, 'listRefunds').mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

describe('My Bookings', () => {
  it('lists upcoming first; started events cannot be cancelled', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([
      booking('1', 'Old show', -3),
      booking('2', 'Later show', 9),
      booking('3', 'Soon show', 2),
    ]);
    renderWithProviders(<MyBookings />, { user: makeUser() });
    await screen.findByText('Soon show');
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => within(li).getByRole('link').textContent)).toEqual(['Soon show', 'Later show', 'Old show']);
    expect(screen.getAllByRole('button', { name: 'Cancel Booking' })).toHaveLength(2);
    expect(within(items[2]!).getByText('This event has started')).toBeInTheDocument();
  });

  it('Cancel removes the booking', async () => {
    let list = [booking('1', 'Soon show', 2)];
    vi.spyOn(bookingsApi, 'listMyBookings').mockImplementation(async () => list);
    const cancel = vi.spyOn(bookingsApi, 'cancelBooking').mockImplementation(async () => {
      list = [];
      return { seatsLeft: 10 };
    });
    const user = userEvent.setup();
    renderWithProviders(<MyBookings />, { user: makeUser() });
    await user.click(await screen.findByRole('button', { name: 'Cancel Booking' }));
    expect(cancel).toHaveBeenCalledWith('event-1');
    expect(await screen.findByText(/You have no bookings yet/)).toBeInTheDocument();
  });

  it('shows a server error when cancelling fails', async () => {
    vi.spyOn(bookingsApi, 'listMyBookings').mockResolvedValue([booking('1', 'Soon show', 2)]);
    vi.spyOn(bookingsApi, 'cancelBooking').mockRejectedValue(new Error('No active booking for this event'));
    const user = userEvent.setup();
    renderWithProviders(<MyBookings />, { user: makeUser() });
    await user.click(await screen.findByRole('button', { name: 'Cancel Booking' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No active booking for this event');
  });
});
