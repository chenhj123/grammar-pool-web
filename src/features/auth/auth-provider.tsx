import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { authApi } from '@/api/auth';
import type { User } from '@/api/types';
import { onSessionEnded } from '@/lib/api-client';
import { tokenStore } from '@/lib/token-store';

import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';

/**
 * Holds the signed-in learner. The tokens live in the token store; this
 * provider only keeps the account and the session status, and reacts to the
 * session ending elsewhere.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  // A reload keeps the refresh token, so the session can be picked up again.
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      if (!tokenStore.getRefreshToken()) {
        if (!cancelled) setStatus('anonymous');
        return;
      }
      try {
        // The access token in memory is gone after a reload; the first
        // request refreshes it.
        const current = await authApi.me();
        if (!cancelled) {
          setUser(current);
          setStatus('authenticated');
        }
      } catch {
        tokenStore.clear();
        if (!cancelled) setStatus('anonymous');
      }
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  // A refresh that fails anywhere ends the session everywhere.
  useEffect(
    () =>
      onSessionEnded(() => {
        setUser(null);
        setStatus('anonymous');
      }),
    [],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const tokens = await authApi.signIn({ email, password });
    tokenStore.set(tokens);
    const current = await authApi.me();
    setUser(current);
    setStatus('authenticated');
  }, []);

  const signUp = useCallback<AuthContextValue['signUp']>(async (input) => {
    const result = await authApi.signUp(input);
    tokenStore.set(result);
    setUser(result.user);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = tokenStore.getRefreshToken();
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
    if (refreshToken) {
      // The token is spent either way; a failure here changes nothing.
      await authApi.revoke(refreshToken).catch(() => undefined);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const current = await authApi.me();
    setUser(current);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      timezone: user?.timezone ?? 'Asia/Shanghai',
      signIn,
      signUp,
      signOut,
      refreshUser,
    }),
    [user, status, signIn, signUp, signOut, refreshUser],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
