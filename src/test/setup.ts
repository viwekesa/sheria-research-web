import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { setToken } from '@/auth/token';
import { corpusStore } from '@/mocks/corpusStore';
import { runStore } from '@/mocks/runStore';
import { server } from '@/mocks/server';
import { resetSims, simConfig } from '@/mocks/sim';

// jsdom has no layout, so it lacks scrollIntoView.
Element.prototype.scrollIntoView ??= () => undefined;

beforeAll(() => {
  // Fast simulated server so tests don't wait on real-time steps.
  simConfig.stepMs = 5;
  simConfig.expiryTtlMs = 400;
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  setToken(null);
  runStore.reset();
  corpusStore.reset();
  resetSims();
});
afterAll(() => server.close());
