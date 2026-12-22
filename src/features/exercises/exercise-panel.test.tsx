import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { describe, expect, it, afterAll, afterEach, beforeAll } from 'vitest';

import type { Exercise } from '@/api/types';
import { AuthProvider } from '@/features/auth/auth-provider';

import { ExercisePanel } from './exercise-panel';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const cloze: Exercise = {
  id: 'ex-1',
  grammarItemId: 'item-1',
  type: 'CLOZE',
  prompt: 'I ____ (never visit) the museum.',
  options: [],
  answer: 'have never visited',
  acceptedAnswers: [],
  explanation: 'never 放在 have 和过去分词之间。',
  createdAt: '2026-12-01T00:00:00.000Z',
};

const choice: Exercise = {
  id: 'ex-2',
  grammarItemId: 'item-1',
  type: 'CHOICE',
  prompt: 'Choose the right form.',
  options: ['has gone', 'have gone', 'has going'],
  answer: 'have gone',
  acceptedAnswers: [],
  explanation: '主语是复数。',
  createdAt: '2026-12-01T00:00:00.000Z',
};

function renderPanel(exercises: Exercise[]) {
  server.use(http.get('/api/v1/exercises', () => HttpResponse.json(exercises)));

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ExercisePanel grammarItemId="item-1" />
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe('练习题', () => {
  it('says when an item has no questions', async () => {
    renderPanel([]);
    expect(await screen.findByText('这个条目还没有练习题，可以让模型出几道。')).toBeInTheDocument();
  });

  it('grades a right answer', async () => {
    let sent: unknown = null;
    server.use(
      http.post('/api/v1/exercises/ex-1/attempts', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          exerciseId: 'ex-1',
          isCorrect: true,
          feedback: null,
          correctAnswer: 'have never visited',
          explanation: 'never 放在 have 和过去分词之间。',
        });
      }),
    );
    renderPanel([cloze]);

    const user = userEvent.setup();
    await user.type(await screen.findByPlaceholderText('写下你的答案'), 'have never visited');
    await user.click(screen.getByRole('button', { name: '作答' }));

    expect(await screen.findByText('答对了')).toBeInTheDocument();
    expect(sent).toEqual({ answer: 'have never visited' });
  });

  it('shows the right answer when the answer is wrong', async () => {
    server.use(
      http.post('/api/v1/exercises/ex-1/attempts', () =>
        HttpResponse.json({
          exerciseId: 'ex-1',
          isCorrect: false,
          feedback: '语序反了',
          correctAnswer: 'have never visited',
          explanation: 'never 放在 have 和过去分词之间。',
        }),
      ),
    );
    renderPanel([cloze]);

    const user = userEvent.setup();
    await user.type(await screen.findByPlaceholderText('写下你的答案'), 'never have visited');
    await user.click(screen.getByRole('button', { name: '作答' }));

    expect(await screen.findByText('答错了，已经记进错题本')).toBeInTheDocument();
    expect(screen.getByText('have never visited')).toBeInTheDocument();
    expect(screen.getByText('语序反了')).toBeInTheDocument();
  });

  it('asks for an answer before sending one', async () => {
    renderPanel([cloze]);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: '作答' }));

    expect(await screen.findByText('先写一个答案')).toBeInTheDocument();
  });

  it('lets a choice be picked and sent', async () => {
    let sent: unknown = null;
    server.use(
      http.post('/api/v1/exercises/ex-2/attempts', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          exerciseId: 'ex-2',
          isCorrect: true,
          feedback: null,
          correctAnswer: 'have gone',
          explanation: '主语是复数。',
        });
      }),
    );
    renderPanel([choice]);

    const user = userEvent.setup();
    await user.click(await screen.findByRole('radio', { name: 'have gone' }));
    await user.click(screen.getByRole('button', { name: '作答' }));

    await waitFor(() => {
      expect(sent).toEqual({ answer: 'have gone' });
    });
    expect(await screen.findByText('答对了')).toBeInTheDocument();
  });
});
