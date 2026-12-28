import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, Platform } from 'react-native';

import { setUsageUser } from '@/lib/analytics';
import { queryClient } from '@/lib/query-client';
import { readSavedSession, supabase } from '@/lib/supabase';

import { readPreferences } from './preferences';

type SessionContextValue = {
  /** null when signed out. */
  session: Session | null;
  /** True until the saved session has been read. */
  isLoading: boolean;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    let isActive = true;
    // Once supabase-js has spoken, what was read from storage is old news.
    let hasSettled = false;

    const apply = (nextSession: Session | null) => {
      const nextUserId = nextSession?.user.id ?? null;
      // Never show one user's cached data to another.
      if (userIdRef.current !== nextUserId) queryClient.clear();
      userIdRef.current = nextUserId;
      // Only with her permission. Without it, nothing is measured.
      const preferences = nextSession && readPreferences(nextSession.user);
      setUsageUser(
        preferences?.sharesUsage ? nextUserId : null,
        preferences?.sharesCrashes ?? false,
      );
      setSession(nextSession);
      setIsLoading(false);
    };

    // Opens the app right away with the saved session. Requests wait on their
    // own until supabase-js renews it.
    void readSavedSession().then((saved) => {
      if (isActive && !hasSettled && saved) apply(saved);
    });

    // Fires once at startup, then on every sign-in, refresh and sign-out.
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event !== 'INITIAL_SESSION' || nextSession) {
        hasSettled = true;
        apply(nextSession);
        // Loads what failed while the session couldn't be renewed.
        if (event === 'TOKEN_REFRESHED') {
          void queryClient.refetchQueries({ predicate: (query) => query.state.status === 'error' });
        }
        return;
      }
      // No session at startup can also mean that it couldn't be renewed. Only a
      // real sign-out, or a session the server rejects, empties the storage.
      void readSavedSession().then((saved) => {
        if (isActive && !hasSettled) apply(saved);
      });
    });
    return () => {
      isActive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // In the browser supabase-js does this by itself.
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    });
    return () => subscription.remove();
  }, []);

  const value = useMemo(() => ({ session, isLoading }), [session, isLoading]);
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}
