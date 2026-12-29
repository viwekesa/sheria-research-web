import { defineConfig, devices } from '@playwright/test';

const MOCK_ENV = { VITE_APP_ENV: 'dev', VITE_MOCK: '1' };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: [['list']],
  use: { trace: 'off' },
  projects: [
    {
      name: 'chromium',
      testIgnore: /oidc\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5173' },
    },
    {
      // Real OIDC (Authorization Code + PKCE) against a fake provider that the test intercepts.
      name: 'oidc',
      testMatch: /oidc\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:5174' },
    },
  ],
  webServer: [
    {
      command: 'npm run dev',
      url: 'http://localhost:5173',
      reuseExistingServer: !process.env['CI'],
      env: MOCK_ENV,
    },
    {
      command: 'npm run dev -- --port 5174 --strictPort',
      url: 'http://localhost:5174',
      reuseExistingServer: !process.env['CI'],
      env: {
        ...MOCK_ENV,
        VITE_AUTH: 'oidc',
        VITE_OIDC_AUTHORITY: 'http://idp.test',
        VITE_OIDC_CLIENT_ID: 'e2e-client',
      },
    },
  ],
});
