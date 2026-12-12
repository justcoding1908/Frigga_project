import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { User } from '../src/api/types';
import { AuthContext, type AuthState } from '../src/auth/AuthContext';

export function makeUser(overrides: Partial<User> = {}): User {
  return { id: 'u1', name: 'Priya', email: 'priya@example.com', role: 'user', ...overrides };
}

interface Options {
  route?: string;
  user?: User | null;
  loading?: boolean;
}

/** Renders with a fresh query client, a memory router and a fake auth session. */
export function renderWithProviders(ui: ReactElement, { route = '/', user = null, loading = false }: Options = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const auth: AuthState = {
    user,
    loading,
    login: async () => undefined,
    register: async () => undefined,
    logout: async () => undefined,
  };
  return render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}
