import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { CategoryStat, ForecastPoint, RetentionPoint, StatsOverview } from '@/api/types';
import { AuthProvider } from '@/features/auth/auth-provider';

import { DashboardPage } from './dashboard-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const overview: StatsOverview = {
  items: 6,
  cards: { new: 3, learning: 1, review: 1, mastered: 1 },
  dueNow: 2,
  dueToday: 4,
  reviewedToday: 5,
  streakDays: 3,
  retention30d: 0.75,
  exerciseAccuracy30d: 0.5,
  openMistakes: 2,
};

const forecast: ForecastPoint[] = [
  { date: '2026-12-22', count: 2 },
  { date: '2026-12-23', count: 0 },
  { date: '2026-12-24', count: 5 },
];

const retention: RetentionPoint[] = [
  { date: '2026-12-22', reviews: 4, remembered: 3 },
  { date: '2026-12-23', reviews: 1, remembered: 1 },
];

const categories: CategoryStat[] = [
  { category: '时态', total: 4, new: 2, learning: 1, review: 0, mastered: 1, due: 2 },
  { category: '从句', total: 2, new: 1, learning: 0, review: 1, mastered: 0, due: 0 },
];

function mockStats() {
  server.use(
    http.get('/api/v1/stats/overview', () => HttpResponse.json(overview)),
    http.get('/api/v1/stats/forecast', () => HttpResponse.json(forecast)),
    http.get('/api/v1/stats/retention', () => HttpResponse.json(retention)),
    http.get('/api/v1/stats/categories', () => HttpResponse.json(categories)),
    http.get('/api/v1/grammar-items/facets', () =>
      HttpResponse.json({
        categories: [],
        tags: [],
        kinds: [
          { name: 'GRAMMAR', count: 4 },
          { name: 'EXPRESSION', count: 2 },
        ],
      }),
    ),
  );
}

function renderDashboard() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <DashboardPage /> },
      { path: '/review', element: <p>复习页</p> },
    ],
    { initialEntries: ['/'] },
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

describe('仪表盘', () => {
  it('shows the numbers the API answers with', async () => {
    mockStats();
    renderDashboard();

    // The number the page leads with.
    expect(await screen.findByText('2', { selector: 'p.text-5xl' })).toBeInTheDocument();
    expect(screen.getByText('今天到期 4 张 · 连续 3 天')).toBeInTheDocument();
    expect(screen.getByText('75.0%')).toBeInTheDocument();
    expect(screen.getByText('50.0%')).toBeInTheDocument();
    expect(screen.getByText('2 道')).toBeInTheDocument();
  });

  it('shows a dash instead of a rate when there is nothing to show', async () => {
    server.use(
      http.get('/api/v1/stats/overview', () =>
        HttpResponse.json({ ...overview, retention30d: null, exerciseAccuracy30d: null }),
      ),
      http.get('/api/v1/stats/forecast', () => HttpResponse.json(forecast)),
      http.get('/api/v1/stats/retention', () => HttpResponse.json(retention)),
      http.get('/api/v1/stats/categories', () => HttpResponse.json(categories)),
      http.get('/api/v1/grammar-items/facets', () =>
        HttpResponse.json({ categories: [], tags: [], kinds: [] }),
      ),
    );
    renderDashboard();

    await waitFor(() => {
      expect(screen.getAllByText('暂无').length).toBe(2);
    });
  });

  it('shows how many entries of each kind there are', async () => {
    mockStats();
    renderDashboard();

    expect(await screen.findByText('类型分布')).toBeInTheDocument();
    expect(await screen.findByText('语法点')).toBeInTheDocument();
    expect(await screen.findByText('4 条')).toBeInTheDocument();
    expect(screen.getByText('表达')).toBeInTheDocument();
    expect(screen.getByText('2 条')).toBeInTheDocument();
  });

  it('offers the forecast as a table, with every value in it', async () => {
    mockStats();
    const user = userEvent.setup();
    renderDashboard();

    const toggles = await screen.findAllByRole('button', { name: '表格' });
    const forecastToggle = toggles[0];
    const retentionToggle = toggles[1];
    if (!forecastToggle || !retentionToggle) throw new Error('图表切换按钮不见了');
    await user.click(forecastToggle);

    // The dates are the ones the API answered with.
    expect(await screen.findByText('2026-12-24')).toBeInTheDocument();
    expect(screen.getByText('2026-12-23')).toBeInTheDocument();
    // The value of a day is in the table, not only in a tooltip.
    expect(screen.getByText('2026-12-22').closest('tr')).toHaveTextContent('2');
    expect(screen.getByText('2026-12-24').closest('tr')).toHaveTextContent('5');
    expect(screen.getByText('2026-12-23').closest('tr')).toHaveTextContent('0');

    await user.click(retentionToggle);
    expect(await screen.findByText('复习')).toBeInTheDocument();
  });

  it('shows the categories as a table', async () => {
    mockStats();
    renderDashboard();

    expect(await screen.findByText('时态')).toBeInTheDocument();
    const row = screen.getByText('时态').closest('tr');
    expect(row).toHaveTextContent('4');
    expect(row).toHaveTextContent('2');
  });
});
