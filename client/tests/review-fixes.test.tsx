import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../src/api/auth';
import * as bookingsApi from '../src/api/bookings';
import * as eventsApi from '../src/api/events';
import { AuthProvider, useAuth } from '../src/auth/AuthContext';
import { queryKeys } from '../src/hooks/queries';
import { safeNext } from '../src/lib/nextPath';
import { Home } from '../src/pages/Home';
import { Login } from '../src/pages/Login';
import { makeUser, renderWithProviders } from './test-utils';

afterEach(() => vi.restoreAllMocks());

const emptyPage = { events: [], page: 1, limit: 20, hasMore: false };

function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="location">{loc.pathname + loc.search}</output>;
}
const currentUrl = () => screen.getByTestId('location').textContent ?? '';

describe('private cache between accounts (real AuthProvider)', () => {
  function Controls() {
    const { user, login, logout } = useAuth();
    return (
      <>
        <p>{user ? user.name : 'signed out'}</p>
        <button onClick={() => void logout()}>out</button>
        <button onClick={() => void login('b@example.com', 'password123')}>in</button>
      </>
    );
  }

  it('drops bookings, own events and attendees on logout and login', async () => {
    vi.spyOn(authApi, 'fetchMe').mockResolvedValue(makeUser({ name: 'A' }));
    vi.spyOn(authApi, 'logout').mockResolvedValue();
    vi.spyOn(authApi, 'login').mockResolvedValue(makeUser({ id: 'u2', name: 'B' }));
    const client = new QueryClient();
    const keys = [queryKeys.myBookings, queryKeys.myEvents, queryKeys.attendees('e1')];
    const fill = () => keys.forEach((k) => client.setQueryData(k, ['private']));
    const cached = () => keys.map((k) => client.getQueryData(k));
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Controls />
        </AuthProvider>
      </QueryClientProvider>,
    );
    await screen.findByText('A');

    fill();
    await user.click(screen.getByRole('button', { name: 'out' }));
    await screen.findByText('signed out');
    expect(cached()).toEqual([undefined, undefined, undefined]);

    fill();
    await user.click(screen.getByRole('button', { name: 'in' }));
    await screen.findByText('B');
    expect(cached()).toEqual([undefined, undefined, undefined]);
  });
});

describe('search', () => {
  const renderHome = () =>
    renderWithProviders(
      <>
        <Home />
        <LocationProbe />
      </>,
    );

  it('does not send a "from" of today or earlier', async () => {
    const search = vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(emptyPage);
    renderHome();
    await screen.findByText(/No upcoming events/);
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2001-01-01' } });
    await waitFor(() => expect(currentUrl()).toContain('from=2001-01-01'));
    for (const [params] of search.mock.calls) expect(params.from).toBeUndefined();
  });

  it('a late location result keeps filters chosen in the meantime', async () => {
    vi.spyOn(eventsApi, 'searchEvents').mockResolvedValue(emptyPage);
    let resolve!: PositionCallback;
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: (ok: PositionCallback) => (resolve = ok) },
      configurable: true,
    });
    const user = userEvent.setup();
    renderHome();
    await user.click(screen.getByRole('button', { name: 'Use my location' }));
    await user.selectOptions(screen.getByLabelText('Category'), 'food');

    resolve({ coords: { latitude: 10, longitude: 20 } } as GeolocationPosition);

    await waitFor(() => expect(currentUrl()).toContain('lat=10.00000'));
    expect(currentUrl()).toContain('category=food');
  });
});

describe('login and sessions', () => {
  it('returns to ?next= after logging in', async () => {
    vi.spyOn(authApi, 'fetchMe').mockRejectedValue(new Error('Not authenticated'));
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login?next=%2Fevents%2Fe1']}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/events/:id" element={<p>event page</p>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </QueryClientProvider>,
    );
    vi.spyOn(authApi, 'login').mockResolvedValue(makeUser());
    await user.type(screen.getByLabelText('Email'), 'a@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('event page')).toBeInTheDocument();
  });

  it('safeNext rejects control characters that browsers would strip', () => {
    expect(safeNext('/\t/evil.example')).toBe('/');
    expect(safeNext('/\n/evil.example')).toBe('/');
  });

  it('a failed bookings check offers a retry instead of "Book a Seat"', async () => {
    const { BookingButton } = await import('../src/components/BookingButton');
    vi.spyOn(bookingsApi, 'listMyBookings').mockRejectedValue(new Error('Server is down'));
    vi.spyOn(bookingsApi, 'listHolds').mockResolvedValue([]);
    const startsAt = new Date(Date.now() + 864e5).toISOString();
    renderWithProviders(
      <BookingButton
        event={{
          id: 'e1',
          title: 'T',
          description: '',
          category: 'music',
          startsAt,
          endsAt: startsAt,
          lat: 0,
          lng: 0,
          address: '',
          capacity: 5,
          seatsBooked: 0,
          seatsLeft: 5,
          organizer: 'o1',
        }}
      />,
      { user: makeUser() },
    );
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Book a Seat' })).not.toBeInTheDocument();
  });
});
