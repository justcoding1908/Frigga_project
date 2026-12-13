import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as bookingsApi from '../src/api/bookings';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { Attendees } from '../src/pages/organizer/Attendees';
import { makeUser, renderWithProviders } from './test-utils';

const now = new Date().toISOString();
const event: EventItem = {
  id: 'e1',
  title: 'Book Club',
  description: '',
  category: 'books',
  startsAt: now,
  endsAt: now,
  lat: 0,
  lng: 0,
  address: '',
  capacity: 20,
  seatsBooked: 1,
  seatsLeft: 19,
  organizer: 'u1',
};

const render = () =>
  renderWithProviders(
    <Routes>
      <Route path="/organizer/events/:id/attendees" element={<Attendees />} />
    </Routes>,
    { route: '/organizer/events/e1/attendees', user: makeUser({ role: 'organizer' }) },
  );

afterEach(() => vi.restoreAllMocks());

describe('Attendees page', () => {
  it('lists name, email and booking time', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event);
    const list = vi.spyOn(bookingsApi, 'listAttendees').mockResolvedValue([
      {
        id: 'b1',
        event: 'e1',
        status: 'active',
        createdAt: now,
        cancelledAt: null,
        user: { id: 'u2', name: 'Ravi', email: 'ravi@example.com' },
      },
    ]);
    render();
    expect(await screen.findByRole('cell', { name: 'Ravi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ravi@example.com' })).toHaveAttribute('href', 'mailto:ravi@example.com');
    expect(screen.getByRole('columnheader', { name: 'Booked at' })).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith('e1');
  });

  it('downloads the list as CSV', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event);
    vi.spyOn(bookingsApi, 'listAttendees').mockResolvedValue([
      { id: 'b1', event: 'e1', status: 'active', createdAt: now, cancelledAt: null, user: { name: 'Ravi', email: 'ravi@example.com' } },
    ]);
    // jsdom has no object URLs and can't follow a download link.
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), 'blob:csv'));
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    render();

    await screen.findByRole('cell', { name: 'Ravi' });
    await user.click(screen.getByRole('button', { name: 'Download CSV' }));

    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('attendees-book-club.csv');
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blobs[0]!);
    });
    expect(text).toContain('"Name","Email","Booked at","Paid (INR)"');
    expect(text).toContain('"Ravi","ravi@example.com",');
  });

  it('shows an empty state', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event);
    vi.spyOn(bookingsApi, 'listAttendees').mockResolvedValue([]);
    render();
    expect(await screen.findByText('Nobody has booked this event yet.')).toBeInTheDocument();
  });

  it('shows the server error for an event you do not own', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event);
    vi.spyOn(bookingsApi, 'listAttendees').mockRejectedValue(new Error('You can only view bookings for your own events'));
    render();
    expect(await screen.findByRole('alert')).toHaveTextContent('your own events');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
