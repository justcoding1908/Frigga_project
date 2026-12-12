import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as authApi from '../api/auth';
import type { RegisterInput } from '../api/auth';
import type { User } from '../api/types';
import { queryKeys } from '../hooks/queries';

export interface AuthState {
  user: User | null;
  /** True until the initial GET /auth/me finishes. */
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext =createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const queryClient = useQueryClient();

  // Cached data that belongs to one account must never be shown to the next one.
  const forgetPrivateData = useCallback(() => {
    for (const queryKey of [queryKeys.myBookings, queryKeys.myEvents, ['attendees']]) {
      queryClient.removeQueries({ queryKey });
    }
  }, [queryClient]);

  // Restore the session from the httpOnly cookie on page load.
  useEffect(() => {
    let cancelled = false;
    authApi
      .fetchMe()
      .then((me) => !cancelled && setUser(me))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const me = await authApi.login(email, password);
      forgetPrivateData();
      setUser(me);
    },
    [forgetPrivateData],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      const me = await authApi.register(input);
      forgetPrivateData();
      setUser(me);
    },
    [forgetPrivateData],
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    forgetPrivateData();
  }, [forgetPrivateData]);

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
