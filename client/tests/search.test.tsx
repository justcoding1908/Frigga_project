import { quickDateRange } from '../src/lib/dates';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import * as eventsApi from '../src/api/events';
import type { EventItem, EventsPage } from '../src/api/types';
import { Home } from '../src/pages/Home';
import { renderWithProviders } from './test-utils';

function makeEvent(n: number, overrides: Partial<EventItem> = {}): EventItem {
  return {
    id: `e${n}`,
    title: `Event ${n}`,
    description: '',
    category: 'music',
    startsAt: '2030-01-01T10:00:00.000Z',
    endsAt: '2030-01-01T12:00:00.000Z',
    lat: 18.75,
    lng: 73.4,
    address: 'Somewhere',
    capacity: 20,
    seatsBooked: 5,
    seatsLeft: 15,
    distanceKm: 2.5,
    organizer: 'o1',
    ...overrides,
  };
}

function page(events: EventItem[], hasMore = false, pageNo = 1): EventsPage {
  return { events, page: pageNo, limit: 20, hasMore };
}

function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="search">{loc.search}</output>;
}

function renderHome(route = '/') {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/" element={<Home />} />
      </Routes>
      <LocationProbe />
    </>,
    { route },
  );
}

let search: MockInstance<typeof eventsApi.searchEvents>;

beforeEach(() => {
  search = vi.spyOn(eventsApi, 'searchEvents');
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Search page', () => {
  it('shows results with distance and seats left', async () => {
    search.mockResolvedValue(page([makeEvent(1), makeEvent(2, { seatsLeft: 0 })]));
    renderHome();
    expect(await screen.findByText('Event 1')).toBeInTheDocument();
    expect(screen.getAllByText(/2.5 km away/).length).toBe(2);
    expect(screen.getByText('No seats left')).toBeInTheDocument();
    expect(screen.getByTestId('event-map')).toHaveTextContent('2 markers');
  });

  it('changing filters updates the URL and the API params', async () => {
    search.mockResolvedValue(page([makeEvent(1)]));
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('Event 1');

    await user.click(screen.getByRole('button', { name: 'Food' }));
    fireEvent.change(screen.getByLabelText(/Radius/), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2030-02-01' } });

    await waitFor(() => {
      const url = new URLSearchParams(screen.getByTestId('search').textContent ?? '');
      expect(url.get('category')).toBe('food');
      expect(url.get('radiusKm')).toBe('40');
      expect(url.get('from')).toBe('2030-02-01');
    });
    await waitFor(() => {
      const last = search.mock.calls.at(-1)![0];
      expect(last).toMatchObject({ category: 'food', radiusKm: 40 });
      expect(last.from).toBeTruthy();
    });
  });

  it('date chips fill in both dates, and a second tap clears them', async () => {
    search.mockResolvedValue(page([makeEvent(1)]));
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('Event 1');
    const url = () => new URLSearchParams(screen.getByTestId('search').textContent ?? '');
    const chip = screen.getByRole('button', { name: 'Next 7 days' });

    await user.click(chip);
    const range = quickDateRange('week');
    await waitFor(() => expect(url().get('from')).toBe(range.from));
    expect(url().get('to')).toBe(range.to);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('To')).toHaveValue(range.to);
    await waitFor(() => expect(search.mock.calls.at(-1)![0].to).toBeTruthy());

    await user.click(chip);
    await waitFor(() => expect(url().has('from')).toBe(false));
    expect(url().has('to')).toBe(false);
    expect(chip).toHaveAttribute('aria-pressed', 'false');
  });

  it('the All chip clears the category', async () => {
    search.mockResolvedValue(page([makeEvent(1)]));
    const user = userEvent.setup();
    renderHome('/?category=arts');
    await screen.findByText('Event 1');
    await user.click(screen.getByRole('button', { name: 'All' }));
    await waitFor(() => expect(screen.getByTestId('search').textContent).not.toContain('category'));
  });

  it('hovering a card lights up its pin, and clicking a pin scrolls to its card', async () => {
    search.mockResolvedValue(page([makeEvent(1), makeEvent(2)]));
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const user = userEvent.setup();
    renderHome();
    const card = (await screen.findByText('Event 2')).closest('li')!;
    const map = screen.getByTestId('event-map');

    await user.hover(card);
    expect(map).toHaveAttribute('data-active', 'e2');
    expect(card).toHaveClass('is-active');
    await user.unhover(card);
    expect(map).toHaveAttribute('data-active', '');

    await user.click(screen.getByRole('button', { name: 'pin e1' }));
    const first = screen.getByText('Event 1').closest('li')!;
    expect(first).toHaveClass('is-active');
    expect(scroll.mock.contexts[0]).toBe(first);
  });

  it('reads filters from the URL', async () => {
    search.mockResolvedValue(page([makeEvent(1)]));
    renderHome('/?lat=19.1&lng=72.9&radiusKm=30&category=arts');
    await screen.findByText('Event 1');
    expect(search.mock.calls[0]![0]).toMatchObject({ lat: 19.1, lng: 72.9, radiusKm: 30, category: 'arts' });
    expect(screen.getByRole('button', { name: 'Arts' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('"Use my location" sets lat/lng', async () => {
    search.mockResolvedValue(page([]));
    const getCurrentPosition = vi.fn((ok: PositionCallback) =>
      ok({ coords: { latitude: 12.34567, longitude: 76.54321 } } as GeolocationPosition),
    );
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
    const user = userEvent.setup();
    renderHome();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    await waitFor(() => {
      const url = new URLSearchParams(screen.getByTestId('search').textContent ?? '');
      expect(url.get('lat')).toBe('12.34567');
      expect(url.get('lng')).toBe('76.54321');
    });
    await waitFor(() => expect(search.mock.calls.at(-1)![0]).toMatchObject({ lat: 12.34567, lng: 76.54321 }));
  });

  it('shows a message when location is denied', async () => {
    search.mockResolvedValue(page([]));
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail: PositionErrorCallback) =>
      fail({ code: 1 } as GeolocationPositionError),
    );
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition }, configurable: true });
    const user = userEvent.setup();
    renderHome();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not get your location/);
  });

  it('shows "Load more" only while hasMore is true, and appends the next page', async () => {
    search
      .mockResolvedValueOnce(page([makeEvent(1)], true, 1))
      .mockResolvedValueOnce(page([makeEvent(2)], false, 2));
    const user = userEvent.setup();
    renderHome();
    await screen.findByText('Event 1');
    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Event 2')).toBeInTheDocument();
    expect(screen.getByText('Event 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    expect(search.mock.calls[1]![0]).toMatchObject({ page: 2 });
  });

  it('shows the empty state', async () => {
    search.mockResolvedValue(page([]));
    renderHome();
    expect(await screen.findByText(/No upcoming events match/)).toBeInTheDocument();
  });

  it('shows the error state', async () => {
    search.mockRejectedValue(new Error('Server is down'));
    renderHome();
    expect(await screen.findByRole('alert')).toHaveTextContent('Server is down');
  });
});
