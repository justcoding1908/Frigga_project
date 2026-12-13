import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as eventsApi from '../src/api/events';
import * as messagesApi from '../src/api/messages';
import type { EventItem } from '../src/api/types';
import { EventDetail } from '../src/pages/EventDetail';
import { renderWithProviders } from './test-utils';

const event: EventItem = {
  id: 'e1',
  title: 'Jazz Night',
  description: 'Live quartet',
  category: 'music',
  startsAt: '2030-01-01T10:00:00.000Z',
  endsAt: '2030-01-01T12:00:00.000Z',
  lat: 23.18,
  lng: 79.98,
  address: 'Town Hall',
  capacity: 20,
  seatsBooked: 5,
  seatsLeft: 15,
  organizer: { id: 'org', name: 'Maya' },
};

beforeEach(() => {
  vi.spyOn(eventsApi, 'getEvent').mockResolvedValue(event);
  vi.spyOn(messagesApi, 'listMessages').mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

const render = () =>
  renderWithProviders(
    <Routes>
      <Route path="/events/:id" element={<EventDetail />} />
    </Routes>,
    { route: '/events/e1' },
  );

describe('event page', () => {
  it('shows how many seats are taken', async () => {
    render();
    const bar = await screen.findByRole('progressbar', { name: 'Seats taken' });
    expect(bar).toHaveAttribute('value', '5');
    expect(bar).toHaveAttribute('max', '20');
  });

  it('Share copies the link to the event', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    render();
    await user.click(await screen.findByRole('button', { name: 'Share' }));
    expect(write).toHaveBeenCalledWith(`${window.location.origin}/events/e1`);
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });

  it('shows the link when copying is not allowed', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render();
    await user.click(await screen.findByRole('button', { name: 'Share' }));
    expect(await screen.findByLabelText('Copy this link')).toHaveValue(`${window.location.origin}/events/e1`);
  });
});
