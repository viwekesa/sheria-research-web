import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'src/api/generated',
      'playwright-report',
      'test-results',
      'public/mockServiceWorker.js',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  jsxA11y.flatConfigs.recommended,
  reactHooks.configs.flat.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      // CLAUDE.md rule 1: nothing sensitive may reach logs. Use no console at all.
      'no-console': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      // CLAUDE.md rule 1: no client-side persistence of sensitive content.
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'No client-side persistence (CLAUDE.md rule 1).' },
        { name: 'sessionStorage', message: 'No client-side persistence (CLAUDE.md rule 1).' },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'window',
          property: 'localStorage',
          message: 'No client-side persistence (CLAUDE.md rule 1).',
        },
        {
          object: 'window',
          property: 'sessionStorage',
          message: 'No client-side persistence (CLAUDE.md rule 1).',
        },
      ],
    },
  },
  {
    // Tests must read web storage to assert that nothing sensitive is written to it.
    files: ['e2e/**/*.ts', 'src/**/*.test.{ts,tsx}'],
    rules: { 'no-restricted-properties': 'off', 'no-restricted-globals': 'off' },
  },
  {
    // The only file allowed to touch web storage: the PKCE transaction state (never tokens).
    files: ['src/auth/oidc.ts'],
    rules: { 'no-restricted-properties': 'off' },
  },
  prettier,
);
