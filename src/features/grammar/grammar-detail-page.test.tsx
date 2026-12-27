import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AuthProvider } from '@/features/auth/auth-provider';
import { tokenStore } from '@/lib/token-store';

import { GrammarDetailPage } from './grammar-detail-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  tokenStore.clear();
});
afterAll(() => server.close());

const item = {
  id: 'item-1',
  kind: 'GRAMMAR' as const,
  title: '现在完成时',
  category: '时态',
  tags: ['since'],
  summary: '表示过去发生的动作对现在造成的影响。',
  explanation: '结构是 **have/has** 加过去分词。',
  usageNotes: '常和 since、for 一起用。',
  difficulty: 3,
  source: 'MANUAL' as const,
  examples: [
    {
      id: 'ex-1',
      sentence: 'I have been here.',
      translation: '我一直在这儿。',
      note: '注意现在时',
    },
  ],
  pitfalls: [
    {
      id: 'pit-1',
      wrong: 'I have gone there.',
      correct: 'I have been there.',
      explanation: 'gone 表示离开并且不回来了。',
    },
  ],
  reviewCard: {
    id: 'card-1',
    status: 'LEARNING' as const,
    stage: 1,
    nextReviewAt: '2026-12-22T12:00:00.000Z',
  },
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

function renderDetail(id = 'item-1') {
  const router = createMemoryRouter(
    [
      { path: '/grammar/:id', element: <GrammarDetailPage /> },
      { path: '/grammar', element: <p>列表页</p> },
      { path: '/grammar/:id/edit', element: <p>编辑页</p> },
    ],
    { initialEntries: [`/grammar/${id}`] },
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

describe('语法条目详情', () => {
  it('shows the item and renders the Markdown', async () => {
    server.use(http.get('/api/v1/grammar-items/item-1', () => HttpResponse.json(item)));

    renderDetail();

    expect(await screen.findByText('现在完成时')).toBeInTheDocument();
    expect(screen.getByText('表示过去发生的动作对现在造成的影响。')).toBeInTheDocument();

    // The Markdown of the explanation is rendered, not shown as source.
    const strong = screen.getByText('have/has');
    expect(strong.tagName).toBe('STRONG');

    expect(screen.getByText('I have been here.')).toBeInTheDocument();
    expect(screen.getByText('我一直在这儿。')).toBeInTheDocument();
    expect(screen.getByText('注意现在时')).toBeInTheDocument();
    expect(screen.getByText('gone 表示离开并且不回来了。')).toBeInTheDocument();
  });

  it('shows where the card stands and offers to take it out of the plan', async () => {
    let removed = false;
    server.use(
      http.get('/api/v1/grammar-items/item-1', () => HttpResponse.json(item)),
      http.delete('/api/v1/review/cards/card-1', () => {
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const user = userEvent.setup();
    renderDetail();

    expect(await screen.findByText('学习中')).toBeInTheDocument();
    expect(screen.getByText('阶梯：第 1 级')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '移出复习计划' }));

    await waitFor(() => {
      expect(removed).toBe(true);
    });
  });

  it('offers to add an item that is not in the plan yet', async () => {
    let enrolled = false;
    server.use(
      http.get('/api/v1/grammar-items/item-1', () =>
        HttpResponse.json({ ...item, reviewCard: null }),
      ),
      http.post('/api/v1/review/cards', () => {
        enrolled = true;
        return HttpResponse.json({ id: 'card-2' });
      }),
    );

    const user = userEvent.setup();
    renderDetail();

    await user.click(await screen.findByRole('button', { name: '加入复习计划' }));

    await waitFor(() => {
      expect(enrolled).toBe(true);
    });
  });

  it('deletes the item after a confirmation', async () => {
    let deleted = false;
    server.use(
      http.get('/api/v1/grammar-items/item-1', () => HttpResponse.json(item)),
      http.delete('/api/v1/grammar-items/item-1', () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const user = userEvent.setup();
    renderDetail();

    await user.click(await screen.findByRole('button', { name: '删除' }));
    await user.click(await screen.findByRole('button', { name: '删除', hidden: false }));

    await waitFor(() => {
      expect(deleted).toBe(true);
    });
  });

  it('turns an example into an expression of its own', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.get('/api/v1/grammar-items/item-1', () => HttpResponse.json(item)),
      http.get('/api/v1/grammar-items/item-2', () =>
        HttpResponse.json({ ...item, id: 'item-2', kind: 'EXPRESSION' }),
      ),
      http.post('/api/v1/grammar-items', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...item, id: 'item-2', kind: 'EXPRESSION' }, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderDetail();

    await user.click(await screen.findByRole('button', { name: '创建表达条目' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });

    const sent = body as unknown as Record<string, unknown>;
    expect(sent.kind).toBe('EXPRESSION');
    expect(sent.title).toBe('I have been here.');
    expect(sent.summary).toBe('我一直在这儿。');
    expect(sent.category).toBe('时态');
    expect(sent.tags).toEqual(['since']);
    expect(sent.addToReview).toBe(true);
    expect(sent.examples).toEqual([
      { sentence: 'I have been here.', translation: '我一直在这儿。', note: '注意现在时' },
    ]);
  });
});
