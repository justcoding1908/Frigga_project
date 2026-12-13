import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { isoToLocalInput } from '../src/lib/dates';
import { EventCreate } from '../src/pages/organizer/EventCreate';
import { EventEdit } from '../src/pages/organizer/EventEdit';
import { makeUser, renderWithProviders } from './test-utils';

const day = 864e5;
const organizer = makeUser({ role: 'organizer' });

function event(offsetDays: number, overrides: Partial<EventItem> = {}): EventItem {
  const start = new Date(Date.now() + offsetDays * day);
  start.setSeconds(0, 0);
  return {
    id: 'e1',
    title: 'Book Club',
    description: 'Monthly',
    category: 'books',
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 3600_000).toISOString(),
    lat: 18.7,
    lng: 73.5,
    address: 'Library',
    capacity: 20,
    seatsBooked: 5,
    seatsLeft: 15,
    organizer: { id: 'u1', name: 'Maya' },
    ...overrides,
  };
}

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const local = (offsetDays: number) => isoToLocalInput(new Date(Date.now() + offsetDays * day).toISOString());

const renderEdit = () =>
  renderWithProviders(
    <Routes>
      <Route path="/organizer/events/:id/edit" element={<EventEdit />} />
      <Route path="/organizer" element={<p>Dashboard</p>} />
    </Routes>,
    { route: '/organizer/events/e1/edit', user: organizer },
  );

afterEach(() => vi.restoreAllMocks());

describe('Event form', () => {
  it('shows validation messages and does not submit', async () => {
    const create = vi.spyOn(eventsApi, 'createEvent');
    const user = userEvent.setup();
    renderWithProviders(<EventCreate />, { user: organizer });

    await user.click(screen.getByRole('button', { name: 'Create event' }));
    expect(screen.getByText('Title must be 3 to 120 characters')).toBeInTheDocument();
    expect(screen.getByText('Choose a category')).toBeInTheDocument();
    expect(screen.getByText('Start date and time are required')).toBeInTheDocument();
    expect(screen.getByText('Capacity must be a whole number from 1 to 100000')).toBeInTheDocument();
    expect(screen.getByText('Click the map to set the location')).toBeInTheDocument();

    type('Starts', local(-1));
    type('Ends', local(-2));
    await user.click(screen.getByRole('button', { name: 'Create event' }));
    expect(screen.getByText('Start must be in the future')).toBeInTheDocument();
    expect(screen.getByText('End must be after the start')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('submits ISO dates and the picked lat/lng', async () => {
    const create = vi.spyOn(eventsApi, 'createEvent').mockResolvedValue(event(2));
    const user = userEvent.setup();
    renderWithProviders(<EventCreate />, { user: organizer });
    const starts = local(2);
    const ends = local(3);

    type('Title', '  Open Mic  ');
    type('Category', 'music');
    type('Starts', starts);
    type('Ends', ends);
    type('Capacity', '30');
    await user.click(screen.getByRole('button', { name: 'Pick location' }));
    await user.click(screen.getByRole('button', { name: 'Create event' }));

    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({
      title: 'Open Mic',
      description: '',
      category: 'music',
      startsAt: new Date(starts).toISOString(),
      endsAt: new Date(ends).toISOString(),
      address: '',
      capacity: 30,
      price: 0,
      lat: 18.75,
      lng: 73.4,
    });
  });

  it('previews the card as the form is filled in', () => {
    renderWithProviders(<EventCreate />, { user: organizer });
    const preview = within(screen.getByRole('region', { name: 'Preview' }));
    expect(preview.getByRole('heading', { name: 'Your event title' })).toBeInTheDocument();
    expect(preview.getByText('Set a capacity')).toBeInTheDocument();

    type('Title', 'Open Mic');
    type('Category', 'music');
    type('Capacity', '30');
    type('Ticket price (₹)', '150');
    expect(preview.getByRole('heading', { name: 'Open Mic' })).toBeInTheDocument();
    expect(preview.getByText('music')).toBeInTheDocument();
    expect(preview.getByText('30 seats left')).toBeInTheDocument();
    expect(preview.getByText('₹150')).toBeInTheDocument();
    expect(preview.queryByRole('link')).not.toBeInTheDocument();
  });

  it('edit mode is prefilled, guards capacity and saves', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event(3));
    const update = vi.spyOn(eventsApi, 'updateEvent').mockResolvedValue(event(3));
    const user = userEvent.setup();
    renderEdit();

    expect(await screen.findByLabelText('Title')).toHaveValue('Book Club');
    expect(screen.getByLabelText('Capacity')).toHaveValue(20);
    expect(screen.getByText('Lat 18.7, lng 73.5')).toBeInTheDocument();

    type('Capacity', '4');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Capacity cannot be lower than seats already booked (5)')).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();

    type('Capacity', '25');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith('e1', expect.objectContaining({ capacity: 25, lat: 18.7, lng: 73.5 }));
  });

  it('a started event is read-only', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event(-1));
    renderEdit();
    expect(await screen.findByLabelText('Title')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it("refuses to edit someone else's event", async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event(3, { organizer: { id: 'other', name: 'Arjun' } }));
    renderEdit();
    expect(await screen.findByRole('alert')).toHaveTextContent('You can only edit your own events.');
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
  });
});
