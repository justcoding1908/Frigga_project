import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';
import { Login } from '../src/pages/Login';
import { Register } from '../src/pages/Register';
import { GuestOnly } from '../src/routes/GuestOnly';
import { makeUser, renderWithProviders } from './test-utils';

function Routed() {
  return (
    <>
      <Link to="/login">nav: log in</Link>
      <Link to="/register">nav: sign up</Link>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>
        <Route path="/" element={<p>home page</p>} />
        <Route path="/bookings" element={<p>my bookings</p>} />
      </Routes>
    </>
  );
}

describe('login and sign-up when already signed in', () => {
  it.each(['/login', '/register'])('sends %s home', (route) => {
    renderWithProviders(<Routed />, { route, user: makeUser() });
    expect(screen.getByText('home page')).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('follows a safe ?next= and ignores an outside one', () => {
    const first = renderWithProviders(<Routed />, { route: '/login?next=%2Fbookings', user: makeUser() });
    expect(screen.getByText('my bookings')).toBeInTheDocument();
    first.unmount();

    renderWithProviders(<Routed />, { route: '/login?next=%2F%2Fevil.example', user: makeUser() });
    expect(screen.getByText('home page')).toBeInTheDocument();
  });

  it('shows no form while the session is still being checked', () => {
    renderWithProviders(<Routed />, { route: '/login', loading: true });
    expect(screen.getByText('Loading…')).toBeInTheDocument();
    expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
  });

  it('is wired into the app', () => {
    renderWithProviders(<App />, { route: '/register', user: makeUser() });
    expect(screen.queryByRole('heading', { name: 'Create an account' })).not.toBeInTheDocument();
  });
});

describe('login form', () => {
  it('starts empty on every visit', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Routed />, { route: '/login' });

    await user.type(screen.getByLabelText('Email'), 'old@example.com');
    await user.type(screen.getByLabelText('Password'), 'old-password');
    // Following the same link again, while already on the page.
    await user.click(screen.getByRole('link', { name: 'nav: log in' }));
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');

    await user.type(screen.getByLabelText('Email'), 'old@example.com');
    await user.click(screen.getByRole('link', { name: 'nav: sign up' }));
    await user.click(screen.getByRole('link', { name: 'nav: log in' }));
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });
});

describe('sign-up form', () => {
  it('asks the browser not to prefill it', () => {
    renderWithProviders(<Routed />, { route: '/register' });
    for (const label of ['Name', 'Email']) expect(screen.getByLabelText(label)).toHaveAttribute('autocomplete', 'off');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password');
  });
});
