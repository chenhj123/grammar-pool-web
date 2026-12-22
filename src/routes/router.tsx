import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';

import { AppShell } from '@/components/layout/app-shell';
import { LoginPage } from '@/features/auth/login-page';
import { RequireAuth } from '@/features/auth/require-auth';
import { SignupPage } from '@/features/auth/signup-page';

/**
 * The pages of the grammar items are loaded when they are first visited, so
 * that the first screen does not carry the whole application.
 */
const grammarList = () =>
  import('@/features/grammar/grammar-list-page').then((module) => ({
    Component: module.GrammarListPage,
  }));

const grammarCreate = () =>
  import('@/features/grammar/grammar-create-page').then((module) => ({
    Component: module.GrammarCreatePage,
  }));

const grammarDetail = () =>
  import('@/features/grammar/grammar-detail-page').then((module) => ({
    Component: module.GrammarDetailPage,
  }));

const grammarEdit = () =>
  import('@/features/grammar/grammar-edit-page').then((module) => ({
    Component: module.GrammarEditPage,
  }));

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell>
          <Outlet />
        </AppShell>
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        lazy: () =>
          import('@/features/stats/dashboard-page').then((module) => ({
            Component: module.DashboardPage,
          })),
      },
      {
        path: 'review',
        lazy: () =>
          import('@/features/review/review-page').then((module) => ({
            Component: module.ReviewPage,
          })),
      },
      {
        path: 'mistakes',
        lazy: () =>
          import('@/features/mistakes/mistake-list-page').then((module) => ({
            Component: module.MistakeListPage,
          })),
      },
      {
        path: 'settings',
        lazy: () =>
          import('@/features/settings/settings-page').then((module) => ({
            Component: module.SettingsPage,
          })),
      },
      { path: 'grammar', lazy: grammarList },
      { path: 'grammar/new', lazy: grammarCreate },
      { path: 'grammar/:id', lazy: grammarDetail },
      { path: 'grammar/:id/edit', lazy: grammarEdit },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
