'use client';

import type { AuthMeResponse } from '@dxr/shared';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError } from './api';
import { createDemoAuthSession } from './demo-data';
import { IS_DEMO_MODE } from './demo-mode';

interface AuthContextValue {
  auth: AuthMeResponse | null;
  loading: boolean;
  refresh: () => Promise<AuthMeResponse | null>;
  setAuth: (next: AuthMeResponse | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthMeResponse | null>(() =>
    IS_DEMO_MODE ? createDemoAuthSession() : null,
  );
  const [loading, setLoading] = useState(!IS_DEMO_MODE);

  const refresh = useCallback(async () => {
    if (IS_DEMO_MODE) {
      const demoSession = createDemoAuthSession();
      setAuth(demoSession);
      setLoading(false);
      return demoSession;
    }
    try {
      const data = await api.me();
      setAuth(data);
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.statusCode === 401) {
        setAuth(null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (IS_DEMO_MODE) return;
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setAuth(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ auth, loading, refresh, setAuth, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
