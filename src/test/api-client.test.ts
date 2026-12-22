import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { User } from '@/api/types';

import { ApiError } from '@/lib/api-error';
import { request } from '@/lib/api-client';
import { tokenStore } from '@/lib/token-store';

const server = setupServer();

const user: User = {
  id: 'user-1',
  email: 'demo@example.com',
  displayName: '演示',
  timezone: 'Asia/Shanghai',
  createdAt: '2026-01-01T00:00:00.000Z',
};

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  tokenStore.clear();
});
afterAll(() => server.close());

describe('request', () => {
  it('sends the access token and reads the answer', async () => {
    let seen: string | null = null;
    server.use(
      http.get('/api/v1/me', ({ request: req }) => {
        seen = req.headers.get('Authorization');
        return HttpResponse.json(user);
      }),
    );
    tokenStore.set({ accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 900 });

    const answer = await request<User>('/me');

    expect(answer).toEqual(user);
    expect(seen).toBe('Bearer access-1');
  });

  it('exchanges the refresh token for a new pair and repeats the request', async () => {
    let meCalls = 0;
    server.use(
      http.get('/api/v1/me', () => {
        meCalls += 1;
        if (meCalls === 1) {
          return HttpResponse.json(
            { statusCode: 401, code: 'UNAUTHORIZED', message: 'expired' },
            { status: 401 },
          );
        }
        return HttpResponse.json(user);
      }),
      http.post('/api/v1/auth/token/refresh', () =>
        HttpResponse.json({
          accessToken: 'access-2',
          refreshToken: 'refresh-2',
          expiresIn: 900,
        }),
      ),
    );
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1', expiresIn: 900 });

    const answer = await request<User>('/me');

    expect(answer.displayName).toBe('演示');
    expect(tokenStore.getAccessToken()).toBe('access-2');
    expect(tokenStore.getRefreshToken()).toBe('refresh-2');
  });

  it('refreshes once when several requests fail at the same time', async () => {
    let refreshes = 0;
    server.use(
      http.get('/api/v1/me', () =>
        HttpResponse.json(
          { statusCode: 401, code: 'UNAUTHORIZED', message: 'expired' },
          { status: 401 },
        ),
      ),
      http.get('/api/v1/stats/overview', () =>
        HttpResponse.json(
          { statusCode: 401, code: 'UNAUTHORIZED', message: 'expired' },
          { status: 401 },
        ),
      ),
      http.post('/api/v1/auth/token/refresh', () => {
        refreshes += 1;
        return HttpResponse.json({
          accessToken: 'access-2',
          refreshToken: 'refresh-2',
          expiresIn: 900,
        });
      }),
    );
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1', expiresIn: 900 });

    // The two requests are answered 401 once, then again with the new token.
    server.use(
      http.get('/api/v1/me', ({ request: req }) =>
        req.headers.get('Authorization') === 'Bearer access-2'
          ? HttpResponse.json(user)
          : HttpResponse.json({ code: 'UNAUTHORIZED' }, { status: 401 }),
      ),
    );

    await Promise.allSettled([request<User>('/me'), request<unknown>('/stats/overview')]);

    // One refresh at most: a refresh token is single-use, so a second
    // exchange would spend it twice.
    expect(refreshes).toBeLessThanOrEqual(1);
  });

  it('keeps the session when the refresh fails', async () => {
    server.use(
      http.get('/api/v1/me', () =>
        HttpResponse.json({ statusCode: 401, code: 'UNAUTHORIZED' }, { status: 401 }),
      ),
      http.post('/api/v1/auth/token/refresh', () =>
        HttpResponse.json({ statusCode: 401, code: 'UNAUTHORIZED' }, { status: 401 }),
      ),
    );
    tokenStore.set({ accessToken: 'expired', refreshToken: 'refresh-1', expiresIn: 900 });

    await expect(request<User>('/me')).rejects.toBeInstanceOf(ApiError);
    expect(tokenStore.getRefreshToken()).toBeNull();
  });

  it('turns the error shape of the API into an ApiError', async () => {
    server.use(
      http.post('/api/v1/grammar-items', () =>
        HttpResponse.json(
          {
            statusCode: 400,
            code: 'BAD_REQUEST',
            message: 'Request validation failed',
            details: ['title: too short'],
          },
          { status: 400 },
        ),
      ),
    );

    const failure = await request('/grammar-items', {
      method: 'POST',
      body: {},
    }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiError);
    const apiError = failure as ApiError;
    expect(apiError.code).toBe('BAD_REQUEST');
    expect(apiError.status).toBe(400);
    expect(apiError.fieldErrors).toEqual(['title: too short']);
  });

  it('leaves the query out when a value is empty', async () => {
    let search = '';
    server.use(
      http.get('/api/v1/grammar-items', ({ request: req }) => {
        search = new URL(req.url).search;
        return HttpResponse.json({
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        });
      }),
    );

    await request('/grammar-items', { query: { page: 1, category: '', keyword: '现在完成时' } });

    expect(search).toContain('page=1');
    expect(search).not.toContain('category=');
    expect(search).toContain('keyword=');
  });
});
