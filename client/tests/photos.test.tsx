import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem } from '../src/api/types';
import { EventCard } from '../src/components/EventList';
import { PhotoGallery } from '../src/components/PhotoGallery';
import { isoToLocalInput } from '../src/lib/dates';
import { MAX_PHOTO_BYTES } from '../src/lib/photos';
import { EventCreate } from '../src/pages/organizer/EventCreate';
import { EventEdit } from '../src/pages/organizer/EventEdit';
import { makeUser, renderWithProviders } from './test-utils';

const organizer = makeUser({ role: 'organizer' });
const inDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString();

const event = (photoIds: string[] = []): EventItem => ({
  id: 'e1',
  title: 'Book Club',
  description: '',
  category: 'books',
  startsAt: inDays(3),
  endsAt: inDays(3.1),
  lat: 23.18,
  lng: 79.98,
  address: '',
  capacity: 20,
  seatsBooked: 0,
  seatsLeft: 20,
  photoIds,
  organizer: { id: 'u1', name: 'Maya' },
});

const image = (name: string, type = 'image/png', size = 10) => new File([new Uint8Array(size)], name, { type });
const pick = (...files: File[]) => fireEvent.change(screen.getByLabelText('Photos'), { target: { files } });
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function fillAndCreate() {
  const user = userEvent.setup();
  type('Title', 'Open Mic');
  type('Category', 'music');
  type('Starts', isoToLocalInput(inDays(2)));
  type('Ends', isoToLocalInput(inDays(3)));
  type('Capacity', '30');
  await user.click(screen.getByRole('button', { name: 'Pick location' }));
  await user.click(screen.getByRole('button', { name: 'Create event' }));
}

const renderOrganizer = (route: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/organizer/events/new" element={<EventCreate />} />
      <Route path="/organizer/events/:id/edit" element={<EventEdit />} />
      <Route path="/organizer" element={<p>Dashboard</p>} />
    </Routes>,
    { route, user: organizer },
  );

afterEach(() => vi.restoreAllMocks());

describe('choosing photos', () => {
  it('explains why a file is refused', () => {
    renderOrganizer('/organizer/events/new');

    pick(image('notes.pdf', 'application/pdf'), image('huge.jpg', 'image/jpeg', MAX_PHOTO_BYTES + 1));
    expect(screen.getByText('notes.pdf: only JPEG, PNG or WebP images')).toBeInTheDocument();
    expect(screen.getByText('huge.jpg: must be 2 MB or smaller')).toBeInTheDocument();

    pick(image('a.png'), image('b.png'), image('c.png'), image('d.png'));
    expect(screen.getByText('d.png: at most 3 photos')).toBeInTheDocument();
    expect(screen.getByLabelText('Photos')).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove b.png' }));
    expect(screen.getByLabelText('Photos')).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Remove b.png' })).not.toBeInTheDocument();
  });

  it('uploads after the new event is saved, in the order picked', async () => {
    const create = vi.spyOn(eventsApi, 'createEvent').mockResolvedValue(event());
    const upload = vi.spyOn(eventsApi, 'uploadPhoto').mockResolvedValue();
    renderOrganizer('/organizer/events/new');
    const [a, b] = [image('a.png'), image('b.png')];

    pick(a, b);
    await fillAndCreate();

    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(create).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls).toEqual([
      ['e1', a],
      ['e1', b],
    ]);
  });

  it('keeps the event and names the photo when an upload fails', async () => {
    const create = vi.spyOn(eventsApi, 'createEvent').mockResolvedValue(event());
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event());
    vi.spyOn(eventsApi, 'uploadPhoto').mockRejectedValue(new Error('Network down'));
    renderOrganizer('/organizer/events/new');

    pick(image('a.png'));
    await fillAndCreate();

    expect(await screen.findByRole('heading', { name: 'Edit event' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('a.png: Network down');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('removes a saved photo only when the form is saved', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event(['p1', 'p2']));
    vi.spyOn(eventsApi, 'updateEvent').mockResolvedValue(event(['p1', 'p2']));
    const remove = vi.spyOn(eventsApi, 'removePhoto').mockResolvedValue();
    const user = userEvent.setup();
    renderOrganizer('/organizer/events/e1/edit');

    await user.click(await screen.findByRole('button', { name: 'Remove photo 1' }));
    expect(remove).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('e1', 'p1'));
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

describe('showing photos', () => {
  it('puts the cover on the card, and a plain block when there is none', () => {
    const { container, unmount } = renderWithProviders(<EventCard event={event(['p1', 'p2'])} />);
    expect(container.querySelector('img.event-cover')).toHaveAttribute('src', eventsApi.photoUrl('e1', 'p1'));
    unmount();

    const empty = renderWithProviders(<EventCard event={event()} />);
    expect(empty.container.querySelector('img')).toBeNull();
    expect(empty.container.querySelector('.event-cover-empty')).not.toBeNull();
  });

  it('switches the large photo from its thumbnails', async () => {
    const user = userEvent.setup();
    render(<PhotoGallery eventId="e1" photoIds={['p1', 'p2']} title="Book Club" />);

    expect(screen.getByAltText('Book Club, photo 1 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show photo 2' }));
    expect(screen.getByAltText('Book Club, photo 2 of 2')).toHaveAttribute('src', eventsApi.photoUrl('e1', 'p2'));
  });
});
