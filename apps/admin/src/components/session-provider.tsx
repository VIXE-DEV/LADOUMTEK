'use client';

import type { SessionInfo } from '@ladoumtek/shared';
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ApiError, apiRequest } from '../lib/api';

const WEB_IDLE_MS = 10 * 60 * 1000;
const HEARTBEAT_MS = 60 * 1000;

interface SessionContextValue {
  session: SessionInfo | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<SessionInfo | null>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const response = await apiRequest<{ session: SessionInfo }>(
        '/auth/session',
      );
      setSession(response.session);
      setError(null);
      return response.session;
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setSession(null);
        setError(null);
        return null;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'La session n’a pas pu être vérifiée.',
      );
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>('/auth/session', { method: 'DELETE' });
    } finally {
      setSession(null);
    }
  }, []);

  useEffect(() => {
    void refresh().catch(() => undefined);
  }, [refresh]);

  useEffect(() => {
    if (!session || session.client !== 'WEB') {
      return;
    }

    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let lastHeartbeat = Date.now();
    const resetIdleTimer = () => {
      if (idleTimer) {
        clearTimeout(idleTimer);
      }
      idleTimer = setTimeout(() => {
        void logout().catch((logoutError: unknown) => {
          setError(
            logoutError instanceof Error
              ? logoutError.message
              : 'La déconnexion a échoué.',
          );
        });
      }, WEB_IDLE_MS);

      const now = Date.now();
      if (now - lastHeartbeat >= HEARTBEAT_MS) {
        lastHeartbeat = now;
        void refresh().catch(() => undefined);
      }
    };

    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((event) =>
      window.addEventListener(event, resetIdleTimer, { passive: true }),
    );
    resetIdleTimer();

    return () => {
      if (idleTimer) {
        clearTimeout(idleTimer);
      }
      activityEvents.forEach((event) =>
        window.removeEventListener(event, resetIdleTimer),
      );
    };
  }, [logout, refresh, session]);

  const value = useMemo(
    () => ({ session, loading, error, refresh, logout }),
    [error, loading, logout, refresh, session],
  );

  return (
    <SessionContext.Provider value={value}>
      {error && (
        <p
          className="fixed bottom-3 right-3 z-50 max-w-lg rounded-md bg-red-50 px-4 py-3 text-red-800 shadow"
          role="alert"
        >
          {error}
        </p>
      )}
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession must be used within SessionProvider.');
  }
  return context;
}
