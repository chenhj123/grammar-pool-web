import { createContext, useContext } from 'react';

import type { User } from '@/api/types';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  /** The learner's own time zone, the one the API counts days in. */
  timezone: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    displayName: string;
    timezone?: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  /** Reads the account again, after a change to the profile. */
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside the auth provider');
  }
  return value;
}
