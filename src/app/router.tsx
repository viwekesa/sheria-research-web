import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { AdminPage } from '@/features/admin/AdminPage';
import { AuditPage } from '@/features/audit/AuditPage';
import { AuthGate } from '@/auth/AuthGate';
import { CallbackPage } from '@/auth/CallbackPage';
import { CALLBACK_PATH } from '@/auth/config';
import { CaseSearchPage } from '@/features/cases/CaseSearchPage';
import { CaseViewerPage } from '@/features/cases/CaseViewerPage';
import { HistoryPage } from '@/features/history/HistoryPage';
import { AskPage } from '@/features/runs/ask/AskPage';
import { RunPage } from '@/features/runs/RunPage';
import { Placeholder } from '@/pages/Placeholder';
import { AppShell } from './layout/AppShell';
import { RoleGuard } from './layout/RoleGuard';

export const routes: RouteObject[] = [
  { path: CALLBACK_PATH, element: <CallbackPage /> },
  {
    element: (
      <AuthGate>
        <AppShell />
      </AuthGate>
    ),
    children: [
      { index: true, element: <AskPage /> },
      { path: 'runs/:id', element: <RunPage /> },
      { path: 'history', element: <HistoryPage /> },
      { path: 'cases', element: <CaseSearchPage /> },
      { path: 'cases/:citation', element: <CaseViewerPage /> },
      {
        path: 'admin',
        element: (
          <RoleGuard allow={['admin']}>
            <AdminPage />
          </RoleGuard>
        ),
      },
      {
        path: 'audit',
        element: (
          <RoleGuard allow={['compliance']}>
            <AuditPage />
          </RoleGuard>
        ),
      },
      { path: '*', element: <Placeholder title="Page not found" slice={1} /> },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
