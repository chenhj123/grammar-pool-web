import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AuthProvider } from '@/features/auth/auth-provider';

import { SettingsPage } from './settings-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const account = {
  id: 'user-1',
  email: 'demo@example.com',
  displayName: '演示',
  timezone: 'Asia/Shanghai',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const settings = {
  enabled: true,
  email: 'demo@example.com',
  notifyAt: '20:00',
  lastSentAt: null,
};

function mockApi() {
  server.use(
    http.get('/api/v1/me', () => HttpResponse.json(account)),
    http.get('/api/v1/notification-settings', () => HttpResponse.json(settings)),
  );
}

function renderSettings() {
  const router = createMemoryRouter([{ path: '/settings', element: <SettingsPage /> }], {
    initialEntries: ['/settings'],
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

describe('设置', () => {
  it('fills the form with the account', async () => {
    mockApi();
    renderSettings();

    await waitFor(() => {
      expect(screen.getByLabelText('昵称')).toHaveValue('演示');
    });
    expect(screen.getByText('邮箱：demo@example.com')).toBeInTheDocument();
  });

  it('saves the name and the time zone', async () => {
    let body: unknown = null;
    mockApi();
    server.use(
      http.patch('/api/v1/me', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...account, ...(body as object) });
      }),
    );

    const user = userEvent.setup();
    renderSettings();

    const field = await screen.findByLabelText('昵称');
    await user.clear(field);
    await user.type(field, '新昵称');
    await user.click(screen.getByRole('button', { name: '保存资料' }));

    await waitFor(() => {
      expect(body).toEqual({ displayName: '新昵称', timezone: 'Asia/Shanghai' });
    });
  });

  it('saves the reminder settings', async () => {
    let body: unknown = null;
    mockApi();
    server.use(
      http.patch('/api/v1/notification-settings', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...settings, ...(body as object) });
      }),
    );

    const user = userEvent.setup();
    renderSettings();

    await waitFor(() => {
      expect(screen.getByLabelText('收信地址')).toHaveValue('demo@example.com');
    });
    expect(screen.getByLabelText('提醒时间')).toHaveValue('20:00');

    const email = screen.getByLabelText('收信地址');
    await user.clear(email);
    await user.type(email, 'me@example.com');
    await user.click(screen.getByRole('button', { name: '保存设置' }));

    await waitFor(() => {
      expect(body).toEqual({
        enabled: true,
        email: 'me@example.com',
        notifyAt: '20:00',
      });
    });
  });

  it('sends a test mail', async () => {
    let called = false;
    mockApi();
    server.use(
      http.post('/api/v1/notification-settings/test', () => {
        called = true;
        return HttpResponse.json({ sent: true, to: 'demo@example.com' });
      }),
    );

    const user = userEvent.setup();
    renderSettings();

    await user.click(await screen.findByRole('button', { name: '发送测试邮件' }));

    await waitFor(() => {
      expect(called).toBe(true);
    });
  });
});
