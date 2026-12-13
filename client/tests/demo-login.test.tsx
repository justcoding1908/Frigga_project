import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthState } from '../src/auth/AuthContext';
import { Login } from '../src/pages/Login';
import { renderWithProviders } from './test-utils';

afterEach(() => vi.unstubAllEnvs());

function renderLogin(login: AuthState['login']) {
  const auth: AuthState = { user: null, loading: false, login, register: async () => undefined, logout: async () => undefined };
  renderWithProviders(
    <AuthContext.Provider value={auth}>
      <Login />
    </AuthContext.Provider>,
  );
}

describe('demo accounts', () => {
  it.each([
    ['Try as user', 'priya.user@nearbuzz.test'],
    ['Try as organizer', 'maya.organizer@nearbuzz.test'],
  ])('"%s" signs in with the seeded account', async (label, email) => {
    const login = vi.fn(async () => undefined);
    const user = userEvent.setup();
    renderLogin(login);
    await user.click(screen.getByRole('button', { name: label }));
    await waitFor(() => expect(login).toHaveBeenCalledWith(email, 'nearbuzz123'));
  });

  it('are hidden in a production build', () => {
    vi.stubEnv('DEV', false);
    renderLogin(async () => undefined);
    expect(screen.queryByRole('button', { name: 'Try as user' })).not.toBeInTheDocument();
  });

  it('can be switched on for a demo build', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEMO_LOGIN', 'true');
    renderLogin(async () => undefined);
    expect(screen.getByRole('button', { name: 'Try as user' })).toBeInTheDocument();
  });
});
