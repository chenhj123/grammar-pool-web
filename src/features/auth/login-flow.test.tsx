import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { tokenStore } from '@/lib/token-store';

import { AuthProvider } from './auth-provider';
import { LoginPage } from './login-page';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  tokenStore.clear();
  localStorage.clear();
});
afterAll(() => server.close());

const account = {
  id: 'user-1',
  email: 'demo@example.com',
  displayName: '演示',
  timezone: 'Asia/Shanghai',
  createdAt: '2026-01-01T00:00:00.000Z',
};

function renderLogin() {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <p>仪表盘</p> },
    ],
    { initialEntries: ['/login'] },
  );
  render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  );
  return router;
}

describe('登录', () => {
  it('用正确的邮箱和密码进入应用', async () => {
    server.use(
      http.post('/api/v1/auth/token', () =>
        HttpResponse.json({
          accessToken: 'access-1',
          refreshToken: 'refresh-1',
          expiresIn: 900,
        }),
      ),
      http.get('/api/v1/me', () => HttpResponse.json(account)),
    );

    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('邮箱'), 'demo@example.com');
    await user.type(screen.getByLabelText('密码'), 'grammar-pool-demo');
    await user.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByText('仪表盘')).toBeInTheDocument();
    expect(tokenStore.getAccessToken()).toBe('access-1');
  });

  it('把密码错误显示出来，并留在登录页', async () => {
    server.use(
      http.post('/api/v1/auth/token', () =>
        HttpResponse.json(
          {
            statusCode: 401,
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password',
          },
          { status: 401 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('邮箱'), 'demo@example.com');
    await user.type(screen.getByLabelText('密码'), 'wrong password');
    await user.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByText('邮箱或密码不正确')).toBeInTheDocument();
    expect(screen.queryByText('仪表盘')).not.toBeInTheDocument();
    expect(tokenStore.getAccessToken()).toBeNull();
  });

  it('把校验失败的消息放在对应的字段上', async () => {
    server.use(
      http.post('/api/v1/auth/token', () =>
        HttpResponse.json(
          {
            statusCode: 400,
            code: 'BAD_REQUEST',
            message: 'Request validation failed',
            details: ['email: Invalid email'],
          },
          { status: 400 },
        ),
      ),
    );

    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText('邮箱'), 'demo@example.com');
    await user.type(screen.getByLabelText('密码'), 'a password');
    await user.click(screen.getByRole('button', { name: '登录' }));

    await waitFor(() => {
      expect(screen.getByText('Invalid email')).toBeInTheDocument();
    });
  });
});
