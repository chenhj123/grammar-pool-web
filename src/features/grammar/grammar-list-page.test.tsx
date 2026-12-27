import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { GrammarItem, Page } from '@/api/types';
import { AuthProvider } from '@/features/auth/auth-provider';

import { GrammarListPage } from './grammar-list-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function makeItem(overrides: Partial<GrammarItem> = {}): GrammarItem {
  return {
    id: 'item-1',
    kind: 'GRAMMAR',
    title: '现在完成时',
    category: '时态',
    tags: ['since', 'for'],
    summary: '表示过去发生的动作对现在造成的影响。',
    explanation: '结构是 have/has 加过去分词。',
    usageNotes: '',
    difficulty: 3,
    source: 'MANUAL',
    examples: [],
    pitfalls: [],
    reviewCard: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-02T00:00:00.000Z',
    ...overrides,
  };
}

function page(items: GrammarItem[]): Page<GrammarItem> {
  return { items, total: items.length, page: 1, pageSize: 20, totalPages: 1 };
}

function renderList(initialPath = '/grammar') {
  const router = createMemoryRouter(
    [
      {
        path: '/grammar',
        element: <GrammarListPage />,
      },
    ],
    { initialEntries: [initialPath] },
  );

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

describe('语法条目列表', () => {
  it('shows the items the API answers with', async () => {
    server.use(
      http.get('/api/v1/grammar-items', () => HttpResponse.json(page([makeItem()]))),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({
          categories: [{ name: '时态', count: 1 }],
          tags: [{ name: 'since', count: 1 }],
        }),
      ),
    );

    renderList();

    expect(await screen.findByText('现在完成时')).toBeInTheDocument();
    expect(screen.getByText('表示过去发生的动作对现在造成的影响。')).toBeInTheDocument();
    expect(screen.getByText('共 1 条')).toBeInTheDocument();
  });

  it('passes the filters on to the API', async () => {
    let search = '';
    server.use(
      http.get('/api/v1/grammar-items', ({ request }) => {
        search = new URL(request.url).search;
        return HttpResponse.json(page([]));
      }),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({ categories: [], tags: [] }),
      ),
    );

    renderList('/grammar?category=%E6%97%B6%E6%80%81&difficulty=3&sort=title');

    await waitFor(() => {
      expect(search).toContain('category=%E6%97%B6%E6%80%81');
    });
    expect(search).toContain('difficulty=3');
    expect(search).toContain('sort=title');
  });

  it('asks the API for the items again when a filter changes', async () => {
    const searches: string[] = [];
    server.use(
      http.get('/api/v1/grammar-items', ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json(page([]));
      }),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({
          categories: [{ name: '时态', count: 1 }],
          tags: [],
        }),
      ),
    );

    const user = userEvent.setup();
    renderList();

    await screen.findByText('还没有语法条目');

    await user.click(screen.getByRole('combobox', { name: '分类' }));
    await user.click(await screen.findByRole('option', { name: '时态（1）' }));

    await waitFor(() => {
      expect(searches.some((search) => search.includes('category=%E6%97%B6%E6%80%81'))).toBe(true);
    });
  });

  it('filters the items by kind', async () => {
    const searches: string[] = [];
    server.use(
      http.get('/api/v1/grammar-items', ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json(page([]));
      }),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({
          categories: [],
          tags: [],
          kinds: [
            { name: 'GRAMMAR', count: 1 },
            { name: 'EXPRESSION', count: 2 },
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    renderList();

    await screen.findByText('还没有语法条目');

    await user.click(screen.getByRole('combobox', { name: '类型' }));
    await user.click(await screen.findByRole('option', { name: '表达' }));

    await waitFor(() => {
      expect(searches.some((search) => search.includes('kind=EXPRESSION'))).toBe(true);
    });
  });

  it('waits for the typing to stop before asking for the items', async () => {
    const searches: string[] = [];
    server.use(
      http.get('/api/v1/grammar-items', ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json(page([]));
      }),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({ categories: [], tags: [] }),
      ),
    );

    const user = userEvent.setup();
    renderList();

    await screen.findByText('还没有语法条目');
    const before = searches.length;

    await user.type(screen.getByLabelText('关键词'), '完成时');

    // The request waits for a pause in the typing.
    expect(searches.length).toBe(before);

    await waitFor(
      () => {
        expect(searches.some((search) => search.includes('keyword='))).toBe(true);
      },
      { timeout: 2000 },
    );
  });
});
