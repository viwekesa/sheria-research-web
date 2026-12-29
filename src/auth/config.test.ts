import { readAuthConfig, safeReturnTo } from './config';

const ORIGIN = 'https://app.example.test';
const FULL = { VITE_OIDC_AUTHORITY: 'https://idp.example.test', VITE_OIDC_CLIENT_ID: 'web' };

describe('readAuthConfig', () => {
  it('uses the dev stub only in the dev environment', () => {
    expect(readAuthConfig({ VITE_APP_ENV: 'dev' }, ORIGIN)).toEqual({ mode: 'stub' });
  });

  it('never allows the stub outside dev, even if asked', () => {
    for (const env of ['prod', 'staging', undefined]) {
      const config = readAuthConfig({ VITE_APP_ENV: env, VITE_AUTH: 'stub', ...FULL }, ORIGIN);
      expect(config.mode).toBe('oidc');
    }
  });

  it('lets dev opt in to real OIDC', () => {
    expect(readAuthConfig({ VITE_APP_ENV: 'dev', VITE_AUTH: 'oidc', ...FULL }, ORIGIN).mode).toBe(
      'oidc',
    );
  });

  it('reports missing settings instead of falling back to the stub', () => {
    expect(readAuthConfig({ VITE_APP_ENV: 'prod' }, ORIGIN)).toEqual({
      mode: 'misconfigured',
      missing: ['VITE_OIDC_AUTHORITY', 'VITE_OIDC_CLIENT_ID'],
    });
  });

  it('derives redirect URIs from the origin and defaults the scope', () => {
    expect(readAuthConfig({ VITE_APP_ENV: 'prod', ...FULL }, ORIGIN)).toMatchObject({
      redirectUri: 'https://app.example.test/auth/callback',
      postLogoutRedirectUri: ORIGIN,
      scope: 'openid profile',
    });
  });
});

describe('safeReturnTo', () => {
  it.each([
    ['/history', '/history'],
    ['/runs/abc', '/runs/abc'],
    ['//evil.test/x', '/'],
    ['https://evil.test', '/'],
    ['/\\evil.test', '/'],
    ['javascript:alert(1)', '/'],
    ['/auth/callback', '/'],
    [undefined, '/'],
    [42, '/'],
  ])('%s -> %s', (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });
});
