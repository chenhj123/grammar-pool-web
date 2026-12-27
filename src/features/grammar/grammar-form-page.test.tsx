import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AuthProvider } from '@/features/auth/auth-provider';
import { tokenStore } from '@/lib/token-store';

import { GrammarCreatePage } from './grammar-create-page';
import { GrammarEditPage } from './grammar-edit-page';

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
    { id: 'ex-1', sentence: 'I have been here.', translation: '我一直在这儿。', note: null },
  ],
  pitfalls: [
    { id: 'pit-1', wrong: 'I have gone there.', correct: 'I have been there.', explanation: null },
  ],
  reviewCard: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-02T00:00:00.000Z',
};

function renderPage(element: React.ReactElement, path: string) {
  const router = createMemoryRouter(
    [
      { path: '/grammar/new', element },
      { path: '/grammar/:id', element: <p>详情页</p> },
      { path: '/grammar/:id/edit', element },
      { path: '/grammar', element: <p>列表页</p> },
    ],
    { initialEntries: [path] },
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

describe('新建条目', () => {
  it('sends the whole item, with the lists complete', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('/api/v1/grammar-items', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.type(screen.getByLabelText('标题'), '现在完成时');
    await user.type(screen.getByLabelText('分类'), '时态');
    await user.type(screen.getByLabelText('摘要'), '表示过去发生的动作对现在造成的影响。');
    await user.type(screen.getByLabelText('讲解（Markdown）'), '结构是 have/has 加过去分词。');

    await user.click(screen.getByRole('button', { name: '添加例句' }));
    await user.type(screen.getByPlaceholderText('英文句子'), 'I have been here.');
    await user.type(screen.getByPlaceholderText('中文翻译'), '我一直在这儿。');

    await user.click(screen.getByRole('button', { name: '添加易错点' }));
    await user.type(screen.getByPlaceholderText('常见的错误写法'), 'I have gone there.');
    await user.type(screen.getByPlaceholderText('正确的写法'), 'I have been there.');

    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });

    const sent = body as unknown as Record<string, unknown>;
    expect(sent.title).toBe('现在完成时');
    expect(sent.category).toBe('时态');
    expect(sent.difficulty).toBe(3);
    expect(sent.addToReview).toBe(true);
    expect(sent.source).toBe('MANUAL');
    // An empty note is left out rather than sent as an empty string.
    expect(sent.examples).toEqual([
      { sentence: 'I have been here.', translation: '我一直在这儿。' },
    ]);
    expect(sent.pitfalls).toEqual([{ wrong: 'I have gone there.', correct: 'I have been there.' }]);
  });

  it('refuses an empty title without asking the API', async () => {
    let called = false;
    server.use(
      http.post('/api/v1/grammar-items', () => {
        called = true;
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.type(screen.getByLabelText('分类'), '时态');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(await screen.findByText('标题不能为空')).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it('adds a tag and keeps it in the request', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('/api/v1/grammar-items', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.type(screen.getByLabelText('标题'), '现在完成时');
    await user.type(screen.getByLabelText('分类'), '时态');
    await user.type(screen.getByLabelText('摘要'), '摘要');
    await user.type(screen.getByLabelText('讲解（Markdown）'), '讲解');
    await user.type(screen.getByLabelText('添加标签'), 'since');
    await user.click(screen.getByRole('button', { name: '添加' }));

    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });
    expect((body as unknown as Record<string, unknown>).tags).toEqual(['since']);
  });

  it('refuses a grammar point without an explanation', async () => {
    let called = false;
    server.use(
      http.post('/api/v1/grammar-items', () => {
        called = true;
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.type(screen.getByLabelText('标题'), '现在完成时');
    await user.type(screen.getByLabelText('分类'), '时态');
    await user.type(screen.getByLabelText('摘要'), '摘要');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(await screen.findByText('讲解不能为空')).toBeInTheDocument();
    expect(called).toBe(false);
  });
});

describe('新建表达条目', () => {
  it('saves an expression with only its English and its Chinese', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post('/api/v1/grammar-items', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.click(screen.getByRole('radio', { name: '表达' }));
    await user.type(screen.getByLabelText('英文表达'), 'take ... into account');
    await user.type(screen.getByLabelText('中文释义'), '把……考虑在内');
    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });

    const sent = body as unknown as Record<string, unknown>;
    expect(sent.kind).toBe('EXPRESSION');
    expect(sent.title).toBe('take ... into account');
    expect(sent.summary).toBe('把……考虑在内');
    // The category falls back to the one of an expression.
    expect(sent.category).toBe('搭配');
    // The explanation is not needed for an expression.
    expect(sent.explanation).toBe('');
  });

  it('keeps the form open for the next expression', async () => {
    const bodies: Record<string, unknown>[] = [];
    server.use(
      http.post('/api/v1/grammar-items', async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json(item, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.click(screen.getByRole('radio', { name: '表达' }));
    await user.type(screen.getByLabelText('英文表达'), 'take ... into account');
    await user.type(screen.getByLabelText('中文释义'), '把……考虑在内');
    await user.click(screen.getByRole('button', { name: '保存并继续录入' }));

    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });

    // The saved entry is cleared, the kind and the category stay.
    await waitFor(() => {
      expect(screen.getByLabelText('英文表达')).toHaveValue('');
    });
    expect(screen.getByLabelText('中文释义')).toHaveValue('');
    expect(screen.getByLabelText('分类')).toHaveValue('搭配');

    await user.type(screen.getByLabelText('英文表达'), 'put off');
    await user.type(screen.getByLabelText('中文释义'), '推迟');
    await user.click(screen.getByRole('button', { name: '保存并继续录入' }));

    await waitFor(() => {
      expect(bodies.length).toBe(2);
    });
    expect(bodies[1]?.title).toBe('put off');
    expect(bodies[1]?.kind).toBe('EXPRESSION');
    expect(bodies[1]?.category).toBe('搭配');
  });

  it('keeps what was typed when the save fails', async () => {
    server.use(
      http.post('/api/v1/grammar-items', () =>
        HttpResponse.json(
          { statusCode: 400, code: 'VALIDATION_FAILED', message: '标题太短了' },
          { status: 400 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderPage(<GrammarCreatePage />, '/grammar/new');

    await user.click(screen.getByRole('radio', { name: '表达' }));
    await user.type(screen.getByLabelText('英文表达'), 'put off');
    await user.type(screen.getByLabelText('中文释义'), '推迟');
    await user.click(screen.getByRole('button', { name: '保存并继续录入' }));

    expect(await screen.findByText('标题太短了')).toBeInTheDocument();
    // The entry is still there, so that it can be fixed.
    expect(screen.getByLabelText('英文表达')).toHaveValue('put off');
  });
});

describe('编辑条目', () => {
  it('fills the form with the item and sends every field back', async () => {
    let body: Record<string, unknown> | null = null;
    server.use(
      http.get('/api/v1/grammar-items/item-1', () => HttpResponse.json(item)),
      http.patch('/api/v1/grammar-items/item-1', async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(item);
      }),
    );

    const user = userEvent.setup();
    renderPage(<GrammarEditPage />, '/grammar/item-1/edit');

    await waitFor(() => {
      expect(screen.getByLabelText('标题')).toHaveValue('现在完成时');
    });
    expect(screen.getByLabelText('分类')).toHaveValue('时态');
    expect(screen.getByLabelText('摘要')).toHaveValue('表示过去发生的动作对现在造成的影响。');
    expect(screen.getByPlaceholderText('英文句子')).toHaveValue('I have been here.');
    expect(screen.getByPlaceholderText('常见的错误写法')).toHaveValue('I have gone there.');

    await user.click(screen.getByRole('button', { name: '保存修改' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });

    const sent = body as unknown as Record<string, unknown>;
    expect(sent.title).toBe('现在完成时');
    // The lists are replaced as a whole, so they are sent complete.
    expect(sent.examples).toEqual([
      { sentence: 'I have been here.', translation: '我一直在这儿。' },
    ]);
    expect(sent.pitfalls).toEqual([{ wrong: 'I have gone there.', correct: 'I have been there.' }]);
    // The API does not take these two on a change.
    expect(sent).not.toHaveProperty('source');
    expect(sent).not.toHaveProperty('addToReview');
  });
});
