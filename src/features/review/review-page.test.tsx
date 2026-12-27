import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { ReviewQueue, ReviewQueueItem } from '@/api/types';
import { AuthProvider } from '@/features/auth/auth-provider';
import { tokenStore } from '@/lib/token-store';

import { ReviewPage } from './review-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  tokenStore.clear();
});
afterAll(() => server.close());

function makeQueueItem(overrides: Partial<ReviewQueueItem> = {}): ReviewQueueItem {
  return {
    card: {
      id: 'card-1',
      grammarItemId: 'item-1',
      stage: 2,
      status: 'REVIEW',
      intervalMinutes: 1440,
      nextReviewAt: '2026-12-23T12:00:00.000Z',
      lastReviewedAt: '2026-12-21T12:00:00.000Z',
      reviewCount: 3,
      lapseCount: 0,
    },
    isNew: false,
    grammarItem: {
      id: 'item-1',
      kind: 'GRAMMAR',
      title: '现在完成时',
      category: '时态',
      tags: ['since'],
      summary: '表示过去发生的动作对现在造成的影响。',
      explanation: '结构是 **have/has** 加过去分词。',
      usageNotes: '',
      difficulty: 3,
      examples: [],
      pitfalls: [],
    },
    exercises: [],
    ...overrides,
  };
}

function makeQueue(items: ReviewQueueItem[]): ReviewQueue {
  return {
    items,
    meta: {
      dueCount: items.length,
      newCount: 0,
      newCardsDeferred: 0,
      newStartedToday: 0,
      dailyNewLimit: 20,
    },
  };
}

/** A card of an expression: the front shows the Chinese, not the English. */
function makeExpressionItem(): ReviewQueueItem {
  const base = makeQueueItem();
  return {
    ...base,
    grammarItem: {
      ...base.grammarItem,
      kind: 'EXPRESSION',
      title: 'take ... into account',
      category: '搭配',
      summary: '把……考虑在内',
      explanation: '',
      usageNotes: '正式场合常用。',
      examples: [
        {
          id: 'ex-1',
          sentence: 'We must take his feelings into account.',
          translation: '我们必须考虑他的感受。',
          note: null,
        },
      ],
    },
  };
}

function renderReview() {
  const router = createMemoryRouter(
    [
      { path: '/review', element: <ReviewPage /> },
      { path: '/grammar', element: <p>列表页</p> },
    ],
    { initialEntries: ['/review'] },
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

describe('复习会话', () => {
  it('shows the front of the card, and the answer only after it is asked for', async () => {
    server.use(
      http.get('/api/v1/review/queue', () => HttpResponse.json(makeQueue([makeQueueItem()]))),
    );

    const user = userEvent.setup();
    renderReview();

    expect(await screen.findByText('现在完成时')).toBeInTheDocument();
    expect(screen.queryByText('表示过去发生的动作对现在造成的影响。')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '显示答案' }));

    expect(screen.getByText('表示过去发生的动作对现在造成的影响。')).toBeInTheDocument();
    // The Markdown of the explanation is rendered.
    expect(screen.getByText('have/has').tagName).toBe('STRONG');
  });

  it('sends the rating together with the stage the queue showed', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.get('/api/v1/review/queue', () => HttpResponse.json(makeQueue([makeQueueItem()]))),
      http.post('/api/v1/review/cards/card-1/reviews', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          card: { id: 'card-1', stage: 3, status: 'REVIEW' },
          outcome: {
            rating: 'GOOD',
            stageBefore: 2,
            stageAfter: 3,
            intervalMinutes: 2880,
            nextReviewAt: '2026-12-24T12:00:00.000Z',
            lapsed: false,
            mastered: false,
          },
        });
      }),
    );

    const user = userEvent.setup();
    renderReview();

    await user.click(await screen.findByRole('button', { name: '显示答案' }));
    await user.click(screen.getByRole('button', { name: /记得/ }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });

    const sent = body as unknown as Record<string, unknown>;
    expect(sent.rating).toBe('GOOD');
    // The stage the queue showed: the API refuses a submission that does
    // not match it.
    expect(sent.stage).toBe(2);
    expect(typeof sent.durationMs).toBe('number');
  });

  it('shows when the card comes back', async () => {
    server.use(
      http.get('/api/v1/review/queue', () => HttpResponse.json(makeQueue([makeQueueItem()]))),
      http.post('/api/v1/review/cards/card-1/reviews', () =>
        HttpResponse.json({
          card: { id: 'card-1', stage: 3, status: 'REVIEW' },
          outcome: {
            rating: 'GOOD',
            stageBefore: 2,
            stageAfter: 3,
            intervalMinutes: 2880,
            nextReviewAt: '2026-12-24T12:00:00.000Z',
            lapsed: false,
            mastered: false,
          },
        }),
      ),
    );

    const user = userEvent.setup();
    renderReview();

    await user.click(await screen.findByRole('button', { name: '显示答案' }));
    await user.click(screen.getByRole('button', { name: /记得/ }));

    expect(await screen.findByText('下次复习：2 天后')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '下一张' })).toBeInTheDocument();
  });

  it('rates the card with the number keys', async () => {
    let rating: string | null = null;
    server.use(
      http.get('/api/v1/review/queue', () => HttpResponse.json(makeQueue([makeQueueItem()]))),
      http.post('/api/v1/review/cards/card-1/reviews', async ({ request }) => {
        rating = ((await request.json()) as { rating: string }).rating;
        return HttpResponse.json({
          card: { id: 'card-1', stage: 1, status: 'LEARNING' },
          outcome: {
            rating: 'FORGOT',
            stageBefore: 2,
            stageAfter: 0,
            intervalMinutes: 5,
            nextReviewAt: '2026-12-22T12:05:00.000Z',
            lapsed: true,
            mastered: false,
          },
        });
      }),
    );

    const user = userEvent.setup();
    renderReview();

    await user.click(await screen.findByRole('button', { name: '显示答案' }));
    await user.keyboard('1');

    await waitFor(() => {
      expect(rating).toBe('FORGOT');
    });
  });

  it('refreshes the queue when the card was already reviewed elsewhere', async () => {
    let queueCalls = 0;
    server.use(
      http.get('/api/v1/review/queue', () => {
        queueCalls += 1;
        return HttpResponse.json(makeQueue([makeQueueItem()]));
      }),
      http.post('/api/v1/review/cards/card-1/reviews', () =>
        HttpResponse.json(
          {
            statusCode: 409,
            code: 'CARD_STAGE_CHANGED',
            message: 'This review was already recorded.',
          },
          { status: 409 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderReview();

    await user.click(await screen.findByRole('button', { name: '显示答案' }));
    await user.click(screen.getByRole('button', { name: /记得/ }));

    expect(await screen.findByText('这张卡片已经复习过了，队列已刷新')).toBeInTheDocument();
    await waitFor(() => {
      expect(queueCalls).toBeGreaterThan(1);
    });
  });

  it('shows the daily limit and the cards held back when the queue is empty', async () => {
    server.use(
      http.get('/api/v1/review/queue', () =>
        HttpResponse.json({
          items: [],
          meta: {
            dueCount: 0,
            newCount: 5,
            newCardsDeferred: 3,
            newStartedToday: 2,
            dailyNewLimit: 2,
          },
        }),
      ),
    );

    renderReview();

    expect(await screen.findByText('这一轮复习完了')).toBeInTheDocument();
    expect(screen.getByText(/还有 3 张新卡被每日上限挡着/)).toBeInTheDocument();
    expect(screen.getByText(/今天已经学了 2 \/ 2 张新卡/)).toBeInTheDocument();
  });

  it('shows the Chinese on the front of an expression card, and the English after it', async () => {
    server.use(
      http.get('/api/v1/review/queue', () => HttpResponse.json(makeQueue([makeExpressionItem()]))),
    );

    const user = userEvent.setup();
    renderReview();

    expect(await screen.findByText('把……考虑在内')).toBeInTheDocument();
    expect(screen.getByText('根据中文说出英文')).toBeInTheDocument();
    // The English itself is the answer, so it is not on the front.
    expect(screen.queryByText('take ... into account')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '显示答案' }));

    expect(screen.getByText('take ... into account')).toBeInTheDocument();
    expect(screen.getByText('我们必须考虑他的感受。')).toBeInTheDocument();
  });

  it('asks the API for the cards of one kind when the scope changes', async () => {
    const searches: string[] = [];
    server.use(
      http.get('/api/v1/review/queue', ({ request }) => {
        searches.push(new URL(request.url).search);
        return HttpResponse.json(makeQueue([]));
      }),
    );

    const user = userEvent.setup();
    renderReview();

    await screen.findByText('这一轮复习完了');

    await user.click(screen.getByRole('combobox', { name: '复习范围' }));
    await user.click(await screen.findByRole('option', { name: '表达' }));

    await waitFor(() => {
      expect(searches.some((search) => search.includes('kind=EXPRESSION'))).toBe(true);
    });
  });
});
