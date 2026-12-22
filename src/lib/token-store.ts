import type { TokenPair } from '@/api/types';

const REFRESH_TOKEN_KEY = 'grammar-pool.refreshToken';

/**
 * The access token lives in memory only: it is short-lived and a page that
 * keeps it out of reach of scripts is the safer place for it. The refresh
 * token has to survive a reload, so it goes into localStorage.
 */
let accessToken: string | null = null;

export const tokenStore = {
  getAccessToken(): string | null {
    return accessToken;
  },

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  set(tokens: TokenPair): void {
    accessToken = tokens.accessToken;
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    } catch {
      // A browser that refuses localStorage still works until the tab closes.
    }
  },

  clear(): void {
    accessToken = null;
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // Nothing to do: the token was not there either.
    }
  },
};
