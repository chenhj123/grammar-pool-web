import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { ImportExportActions } from './import-export-actions';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function renderActions() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <ImportExportActions />
    </QueryClientProvider>,
  );
}

describe('导入导出', () => {
  it('reports the rows that did not pass, and imports the rest', async () => {
    let body: string | null = null;
    server.use(
      http.post('/api/v1/grammar-items/import', async ({ request }) => {
        body = await request.text();
        return HttpResponse.json({
          imported: 2,
          failed: [{ row: 3, message: 'title: Required' }],
        });
      }),
    );

    const user = userEvent.setup();
    renderActions();

    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('the file field is missing');
    const file = new File(['[]'], 'items.json', { type: 'application/json' });
    await user.upload(input, file);

    expect(await screen.findByText('导入了 2 条，1 条没有通过检查')).toBeInTheDocument();
    expect(screen.getByText('第 3 行：title: Required')).toBeInTheDocument();

    const sent = body as unknown as string;
    expect(sent).toContain('name="format"');
    expect(sent).toContain('json');
    expect(sent).toContain('name="addToReview"');
    expect(sent).toContain('filename="items.json"');
  });

  it('leaves out the review plan when the box is cleared', async () => {
    let body: string | null = null;
    server.use(
      http.post('/api/v1/grammar-items/import', async ({ request }) => {
        body = await request.text();
        return HttpResponse.json({ imported: 1, failed: [] });
      }),
    );

    const user = userEvent.setup();
    renderActions();

    await user.click(await screen.findByRole('checkbox'));

    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('the file field is missing');
    await user.upload(input, new File(['[]'], 'items.json', { type: 'application/json' }));

    await waitFor(() => {
      expect(body).not.toBeNull();
    });
    const sent = body as unknown as string;
    expect(sent).toMatch(/name="addToReview"\r\n\r\nfalse/);
  });

  it('downloads the export with the name the API gives', async () => {
    const createObjectURL = vi.fn(() => 'blob:grammar-pool');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });

    server.use(
      http.get('/api/v1/grammar-items/export', () =>
        HttpResponse.json(
          { version: 1, items: [] },
          {
            headers: {
              'Content-Disposition': 'attachment; filename="grammar-pool-2026-12-23.json"',
            },
          },
        ),
      ),
    );

    const clicks: { download: string; href: string }[] = [];
    const originalCreate = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = originalCreate(tag) as HTMLAnchorElement;
      if (tag === 'a') {
        element.click = () => clicks.push({ download: element.download, href: element.href });
      }
      return element;
    });

    const user = userEvent.setup();
    renderActions();

    await user.click(screen.getByRole('button', { name: '导出 JSON' }));

    await waitFor(() => {
      expect(clicks).toHaveLength(1);
    });
    expect(clicks[0]?.download).toBe('grammar-pool-2026-12-23.json');
  });
});
