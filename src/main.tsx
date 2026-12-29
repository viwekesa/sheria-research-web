import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from '@/app/Providers';
import { createQueryClient } from '@/app/queryClient';
import { createRouter } from '@/app/router';
import { AuthProvider } from '@/auth/AuthProvider';
import { readAuthConfig } from '@/auth/config';
import { createOidcClient } from '@/auth/oidc';
import { initDevToken } from '@/auth/token';

async function start(): Promise<void> {
  const config = readAuthConfig(import.meta.env, window.location.origin);
  if (config.mode === 'stub') initDevToken(window.location.search);

  if (import.meta.env.VITE_APP_ENV === 'dev' && import.meta.env.VITE_MOCK === '1') {
    const { worker } = await import('@/mocks/browser');
    await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
  }

  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root');

  const app = <RouterProvider router={createRouter()} />;
  createRoot(root).render(
    <StrictMode>
      <Providers client={createQueryClient()}>
        {config.mode === 'stub' ? (
          app
        ) : (
          <AuthProvider
            config={config}
            client={config.mode === 'oidc' ? createOidcClient(config) : undefined}
          >
            {app}
          </AuthProvider>
        )}
      </Providers>
    </StrictMode>,
  );
}

void start();
