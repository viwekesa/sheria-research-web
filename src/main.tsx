import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from '@/app/Providers';
import { createQueryClient } from '@/app/queryClient';
import { createRouter } from '@/app/router';
import { initDevToken } from '@/auth/token';

async function start(): Promise<void> {
  initDevToken(window.location.search);

  if (import.meta.env.VITE_APP_ENV === 'dev' && import.meta.env.VITE_MOCK === '1') {
    const { worker } = await import('@/mocks/browser');
    await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
  }

  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root');
  createRoot(root).render(
    <StrictMode>
      <Providers client={createQueryClient()}>
        <RouterProvider router={createRouter()} />
      </Providers>
    </StrictMode>,
  );
}

void start();
