import type { TokenPair } from '@/api/types';

import { ApiError, NetworkError } from './api-error';
import { tokenStore } from './token-store';

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

/** Most calls answer in well under a second. */
const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * The language model answers in minutes, not seconds: the backend waits up
 * to two minutes per attempt and asks the model a second time when the
 * answer does not fit. A shorter deadline would cut the answer off.
 */
export const AI_TIMEOUT_MS = 300_000;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  body?: unknown;
  /** A body that is already encoded, with the headers that go with it. */
  rawBody?: Uint8Array<ArrayBuffer>;
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** The answer is a file rather than JSON. */
  blob?: boolean;
  /** The request carries no bearer token. */
  anonymous?: boolean;
}

/** Listeners the auth layer registers to learn that the session ended. */
type SessionListener = () => void;
const sessionListeners = new Set<SessionListener>();

export function onSessionEnded(listener: SessionListener): () => void {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
}

function notifySessionEnded(): void {
  for (const listener of sessionListeners) {
    listener();
  }
}

/** The refresh in flight, so that parallel 401s lead to one refresh. */
let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStore.getRefreshToken();
  if (!refreshToken) {
    return null;
  }

  try {
    const response = await fetch(`${BASE_URL}/auth/token/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) {
      tokenStore.clear();
      return null;
    }
    const tokens = (await response.json()) as TokenPair;
    tokenStore.set(tokens);
    return tokens.accessToken;
  } catch {
    // A network failure is not the end of the session: the token may still
    // be good once the network comes back.
    return null;
  }
}

/**
 * Exchanges the refresh token for a new pair. Every caller that gets a 401
 * at the same time waits for the same exchange, because a refresh token is
 * single-use: two parallel exchanges would spend it twice.
 */
function refreshOnce(): Promise<string | null> {
  if (!refreshInFlight) {
    const pending = refreshAccessToken();
    refreshInFlight = pending;
    const clear = () => {
      if (refreshInFlight === pending) {
        refreshInFlight = null;
      }
    };
    pending.then(clear, clear);
  }
  return refreshInFlight;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      url.searchParams.set(key, String(value));
    }
  }
  return `${url.pathname}${url.search}`;
}

async function readError(response: Response): Promise<ApiError> {
  let code = `HTTP_${response.status}`;
  let message = response.statusText || '请求失败';
  let details: unknown;
  try {
    const body = (await response.json()) as {
      code?: string;
      message?: string;
      details?: unknown;
    };
    if (body.code) code = body.code;
    if (body.message) message = body.message;
    details = body.details;
  } catch {
    // The body was not the error shape the interface promises.
  }
  return new ApiError(response.status, code, message, details);
}

/** Combines the caller's signal with the timeout into one signal. */
function withTimeout(
  timeoutMs: number,
  signal?: AbortSignal,
): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  return {
    signal: controller.signal,
    cancel: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

/**
 * Calls the API and answers with the response itself. A 401 leads to one
 * refresh and one retry; the request is never sent twice otherwise.
 */
export async function rawRequest(path: string, options: RequestOptions = {}): Promise<Response> {
  const { method = 'GET', body, rawBody, query, signal, anonymous } = options;

  const send = async (accessToken: string | null): Promise<Response> => {
    const headers: Record<string, string> = { ...options.headers };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const { signal: timed, cancel } = withTimeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, signal);
    try {
      return await fetch(buildUrl(path, query), {
        method,
        headers,
        body: rawBody ?? (body !== undefined ? JSON.stringify(body) : undefined),
        signal: timed,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new NetworkError('无法连接服务器', error);
    } finally {
      cancel();
    }
  };

  let response = await send(anonymous ? null : tokenStore.getAccessToken());

  if (response.status === 401 && !anonymous) {
    const fresh = await refreshOnce();
    if (!fresh) {
      tokenStore.clear();
      notifySessionEnded();
      throw await readError(response);
    }
    response = await send(fresh);
  }

  if (!response.ok) {
    throw await readError(response);
  }

  return response;
}

/**
 * Calls the API and answers with its JSON, or throws an `ApiError` the
 * interface can turn into a message.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { blob } = options;
  const response = await rawRequest(path, options);

  if (blob) {
    return (await response.blob()) as T;
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
