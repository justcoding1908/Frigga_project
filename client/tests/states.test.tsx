import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { errorMessage } from '../src/api/client';
import * as eventsApi from '../src/api/events';
import { EventDetail } from '../src/pages/EventDetail';
import { Home } from '../src/pages/Home';
import { renderWithProviders } from './test-utils';

vi.mock('../src/components/EventMap', () => ({ EventMap: () => <div /> }));

const nothing = { events: [], page: 1, limit: 20, hasMore: false };
const failure = (status: number, data: unknown = {}) =>
  new AxiosError('Request failed', 'ERR', undefined, undefined, { status, data } as AxiosResponse);

let search: MockInstance<typeof eventsApi.searchEvents>;
beforeEach(() => {
  search = vi.spyOn(eventsApi, 'searchEvents');
});
afterEach(() => vi.restoreAllMocks());

function Url() {
  return <p data-testid="url">{useLocation().search}</p>;
}
const renderSearch = (route = '/') =>
  renderWithProviders(
    <>
      <Home />
      <Url />
    </>,
    { route },
  );

describe('loading, empty and error states', () => {
  it('shows placeholders while the search is running', () => {
    search.mockReturnValue(new Promise(() => {}));
    renderSearch();
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
  });

  it('an empty search can clear the filters or widen the area', async () => {
    search.mockResolvedValue(nothing);
    const user = userEvent.setup();
    renderSearch('/?category=music');
    await user.click(await screen.findByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.getByTestId('url')).not.toHaveTextContent('category'));

    await user.click(await screen.findByRole('button', { name: 'Search within 100 km' }));
    await waitFor(() => expect(screen.getByTestId('url')).toHaveTextContent('radiusKm=100'));
  });

  it('a failed search can be retried', async () => {
    search.mockRejectedValueOnce(new AxiosError('Network Error')).mockResolvedValue(nothing);
    const user = userEvent.setup();
    renderSearch();
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't reach NearBuzz");
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No upcoming events match these filters')).toBeInTheDocument();
  });

  it('a missing event says so and links back, with no retry', async () => {
    vi.spyOn(eventsApi, 'getEvent').mockRejectedValue(failure(404, { error: 'Event not found' }));
    renderWithProviders(
      <Routes>
        <Route path="/events/:id" element={<EventDetail />} />
      </Routes>,
      { route: '/events/nope' },
    );
    expect(await screen.findByText("We couldn't find that event")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Browse events' })).toHaveAttribute('href', '/events');
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('keeps server messages and replaces technical ones', () => {
    expect(errorMessage(failure(409, { error: 'No seats left' }))).toBe('No seats left');
    expect(errorMessage(failure(500))).toBe('Something went wrong on our side. Please try again in a moment.');
  });
});
