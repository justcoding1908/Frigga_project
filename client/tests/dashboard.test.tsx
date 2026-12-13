import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { Dashboard } from '../src/pages/organizer/Dashboard';
import { makeUser, renderWithProviders } from './test-utils';

const day = 864e5;

function event(id: string, title: string, offsetDays: number): EventItem {
  const startsAt = new Date(Date.now() + offsetDays * day).toISOString();
  return {
    id,
    title,
    description: '',
    category: 'music',
    startsAt,
    endsAt: startsAt,
    lat: 0,
    lng: 0,
    address: '',
    capacity: 10,
    seatsBooked: 3,
    seatsLeft: 7,
    organizer: 'u1',
  };
}

const organizer = makeUser({ role: 'organizer' });

afterEach(() => vi.restoreAllMocks());

describe('Organizer dashboard', () => {
  it('splits events into upcoming and past with seat counts and links', async () => {
    vi.spyOn(eventsApi, 'listMyEvents').mockResolvedValue([event('1', 'Old gig', -2), event('2', 'Next gig', 2)]);
    renderWithProviders(<Dashboard />, { user: organizer });

    const upcoming = await screen.findByRole('region', { name: 'Upcoming' });
    const past = screen.getByRole('region', { name: 'Past' });
    expect(within(upcoming).getByText('Next gig')).toBeInTheDocument();
    expect(within(upcoming).getByText('3 of 10 seats booked')).toBeInTheDocument();
    expect(within(upcoming).getByRole('link', { name: 'Edit' })).toHaveAttribute('href', '/organizer/events/2/edit');
    expect(within(upcoming).getByRole('link', { name: 'Attendees' })).toHaveAttribute(
      'href',
      '/organizer/events/2/attendees',
    );
    expect(within(past).getByText('Old gig')).toBeInTheDocument();
    expect(within(past).getByRole('link', { name: 'View' })).toBeInTheDocument();
    expect(within(past).queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows totals, the average fill rate and a bar per event', async () => {
    vi.spyOn(eventsApi, 'listMyEvents').mockResolvedValue([
      event('1', 'Old gig', -2),
      { ...event('2', 'Next gig', 2), capacity: 100, seatsBooked: 90, seatsLeft: 10 },
    ]);
    renderWithProviders(<Dashboard />, { user: organizer });

    const bar = await screen.findByRole('progressbar', { name: 'Seats booked for Next gig' });
    expect(bar).toHaveAttribute('value', '90');
    expect(bar).toHaveAttribute('max', '100');
    const total = (label: string) => screen.getByText(label).nextElementSibling;
    expect(total('Total events')).toHaveTextContent('2');
    expect(total('Total bookings')).toHaveTextContent('93');
    // 30% and 90%, each event counting once.
    expect(total('Average fill rate')).toHaveTextContent('60%');
  });

  it('asks for confirmation before deleting', async () => {
    let list = [event('2', 'Next gig', 2)];
    vi.spyOn(eventsApi, 'listMyEvents').mockImplementation(async () => list);
    const remove = vi.spyOn(eventsApi, 'deleteEvent').mockImplementation(async () => {
      list = [];
    });
    const user = userEvent.setup();
    renderWithProviders(<Dashboard />, { user: organizer });

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(remove).toHaveBeenCalledWith('2');
    expect(await screen.findByText(/haven't created any events/)).toBeInTheDocument();
  });
});
