import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { Mistake } from '@/api/types';
import { AuthProvider } from '@/features/auth/auth-provider';

import { MistakeListPage } from './mistake-list-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const mistake: Mistake = {
  id: 'mistake-1',
  grammarItemId: 'item-1',
  grammarItemTitle: '现在完成时',
  exercise: {
    id: 'ex-1',
    type: 'CLOZE',
    prompt: 'I ____ (never visit) the museum.',
    options: [],
    answer: 'have never visited',
    explanation: 'never 放在 have 和过去分词之间。',
  },
  wrongAnswer: 'never have visited',
  note: null,
  resolvedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

function renderMistakes(path = '/mistakes') {
  const router = createMemoryRouter([{ path: '/mistakes', element: <MistakeListPage /> }], {
    initialEntries: [path],
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

describe('错题本', () => {
  it('shows the mistake with the wrong and the right answer', async () => {
    server.use(
      http.get('/api/v1/mistakes', () =>
        HttpResponse.json({
          items: [mistake],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        }),
      ),
    );

    renderMistakes();

    expect(await screen.findByText('现在完成时')).toBeInTheDocument();
    expect(screen.getByText('你的答案：never have visited')).toBeInTheDocument();
    expect(screen.getByText('have never visited')).toBeInTheDocument();
    expect(screen.getByText('还没有备注')).toBeInTheDocument();
  });

  it('saves a note', async () => {
    let body: unknown = null;
    server.use(
      http.get('/api/v1/mistakes', () =>
        HttpResponse.json({
          items: [mistake],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        }),
      ),
      http.patch('/api/v1/mistakes/mistake-1', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...mistake, note: '语序搞反了' });
      }),
    );

    const user = userEvent.setup();
    renderMistakes();

    await user.click(await screen.findByRole('button', { name: '写备注' }));
    await user.type(screen.getByPlaceholderText('写下自己当时为什么错'), '语序搞反了');
    await user.click(screen.getByRole('button', { name: '保存备注' }));

    await waitFor(() => {
      expect(body).toEqual({ note: '语序搞反了' });
    });
  });

  it('sends an empty note as null, which clears it', async () => {
    let body: unknown = null;
    server.use(
      http.get('/api/v1/mistakes', () =>
        HttpResponse.json({
          items: [{ ...mistake, note: '旧的备注' }],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        }),
      ),
      http.patch('/api/v1/mistakes/mistake-1', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...mistake, note: null });
      }),
    );

    const user = userEvent.setup();
    renderMistakes();

    await user.click(await screen.findByRole('button', { name: '改备注' }));
    const field = screen.getByPlaceholderText('写下自己当时为什么错');
    await user.clear(field);
    await user.click(screen.getByRole('button', { name: '保存备注' }));

    await waitFor(() => {
      expect(body).toEqual({ note: null });
    });
  });

  it('marks a mistake as learned and deletes it', async () => {
    const resolved: string[] = [];
    const deleted: string[] = [];
    server.use(
      http.get('/api/v1/mistakes', () =>
        HttpResponse.json({
          items: [mistake],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        }),
      ),
      http.post('/api/v1/mistakes/mistake-1/resolve', () => {
        resolved.push('mistake-1');
        return HttpResponse.json({ ...mistake, resolvedAt: '2026-12-23T00:00:00.000Z' });
      }),
      http.delete('/api/v1/mistakes/mistake-1', () => {
        deleted.push('mistake-1');
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const user = userEvent.setup();
    renderMistakes();

    await user.click(await screen.findByRole('button', { name: '标记已掌握' }));
    await waitFor(() => {
      expect(resolved).toEqual(['mistake-1']);
    });

    await user.click(screen.getByRole('button', { name: '删除' }));
    await waitFor(() => {
      expect(deleted).toEqual(['mistake-1']);
    });
  });

  it('asks the API for the mistakes of the chosen status', async () => {
    const searches: string[] = [];
    server.use(
      http.get('/api/v1/mistakes', ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json({
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        });
      }),
    );

    const user = userEvent.setup();
    renderMistakes('/mistakes?status=resolved');

    await waitFor(() => {
      expect(searches.some((search) => search.includes('status=resolved'))).toBe(true);
    });

    await user.click(screen.getByRole('tab', { name: '全部' }));

    await waitFor(() => {
      expect(searches.some((search) => search.includes('status=all'))).toBe(true);
    });
  });
});
