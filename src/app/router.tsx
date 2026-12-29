import { createBrowserRouter, type RouteObject } from 'react-router-dom';
import { Placeholder } from '@/pages/Placeholder';
import { AppShell } from './layout/AppShell';
import { RoleGuard } from './layout/RoleGuard';

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    children: [
      { index: true, element: <Placeholder title="Ask" slice={2} /> },
      { path: 'history', element: <Placeholder title="History" slice={5} /> },
      { path: 'cases', element: <Placeholder title="Case search" slice={5} /> },
      {
        path: 'admin',
        element: (
          <RoleGuard allow={['admin']}>
            <Placeholder title="Admin" slice={6} />
          </RoleGuard>
        ),
      },
      {
        path: 'audit',
        element: (
          <RoleGuard allow={['compliance']}>
            <Placeholder title="Audit" slice={6} />
          </RoleGuard>
        ),
      },
      { path: '*', element: <Placeholder title="Page not found" slice={1} /> },
    ],
  },
];

export const createRouter = () => createBrowserRouter(routes);
