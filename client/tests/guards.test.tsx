import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { RequireAuth } from '../src/routes/RequireAuth';
import { RequireRole } from '../src/routes/RequireRole';
import { safeNext } from '../src/lib/nextPath';
import { makeUser, renderWithProviders } from './test-utils';

function LoginProbe() {
  const loc = useLocation();
  return <p>login page {loc.search}</p>;
}

function Routed() {
  return (
    <Routes>
      <Route path="/login" element={<LoginProbe />} />
      <Route element={<RequireAuth />}>
        <Route path="/bookings" element={<p>my bookings</p>} />
        <Route element={<RequireRole role="organizer" />}>
          <Route path="/organizer" element={<p>dashboard</p>} />
        </Route>
      </Route>
    </Routes>
  );
}

describe('route guards', () => {
  it('sends signed-out users to /login?next=…', () => {
    renderWithProviders(<Routed />, { route: '/bookings' });
    expect(screen.getByText(/login page/)).toHaveTextContent('?next=%2Fbookings');
  });

  it('waits while the session is loading instead of redirecting', () => {
    renderWithProviders(<Routed />, { route: '/bookings', loading: true });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('lets a signed-in user through', () => {
    renderWithProviders(<Routed />, { route: '/bookings', user: makeUser() });
    expect(screen.getByText('my bookings')).toBeInTheDocument();
  });

  it('keeps a plain user out of organizer pages', () => {
    renderWithProviders(<Routed />, { route: '/organizer', user: makeUser({ role: 'user' }) });
    expect(screen.queryByText('dashboard')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/organizers only/);
  });

  it('lets an organizer into organizer pages', () => {
    renderWithProviders(<Routed />, { route: '/organizer', user: makeUser({ role: 'organizer' }) });
    expect(screen.getByText('dashboard')).toBeInTheDocument();
  });
});

describe('safeNext', () => {
  it('keeps in-app paths and rejects external ones', () => {
    expect(safeNext('/events/1?x=2')).toBe('/events/1?x=2');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext(null)).toBe('/');
  });
});
