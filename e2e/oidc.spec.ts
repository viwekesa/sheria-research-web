import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

const IDP = 'http://idp.test';
const APP = 'http://localhost:5174';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

interface IdpState {
  authorizeUrls: URL[];
  tokenBodies: URLSearchParams[];
  logoutRequests: number;
}

/**
 * A fake identity provider. It does what a real one does for Authorization Code + PKCE:
 * discovery, redirect back with code and state, and a token endpoint that returns an id_token
 * carrying the nonce. `accessToken` is what the (mock) API will be handed.
 */
async function fakeIdp(page: Page, opts: { accessToken: string }): Promise<IdpState> {
  const state: IdpState = { authorizeUrls: [], tokenBodies: [], logoutRequests: 0 };
  let nonce = '';
  let loggedOut = false;

  await page.context().route(`${IDP}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });

    switch (url.pathname) {
      case '/.well-known/openid-configuration':
        return route.fulfill({
          headers: CORS,
          json: {
            issuer: IDP,
            authorization_endpoint: `${IDP}/authorize`,
            token_endpoint: `${IDP}/token`,
            end_session_endpoint: `${IDP}/logout`,
            jwks_uri: `${IDP}/jwks`,
            response_types_supported: ['code'],
            code_challenge_methods_supported: ['S256'],
          },
        });
      case '/authorize': {
        state.authorizeUrls.push(url);
        if (loggedOut) {
          return route.fulfill({
            contentType: 'text/html',
            body: '<h1>Identity provider login</h1>',
          });
        }
        nonce = url.searchParams.get('nonce') ?? '';
        const back = new URL(url.searchParams.get('redirect_uri') ?? '');
        back.searchParams.set('code', 'fake-auth-code');
        back.searchParams.set('state', url.searchParams.get('state') ?? '');
        return route.fulfill({ status: 302, headers: { location: back.toString() } });
      }
      case '/token': {
        state.tokenBodies.push(new URLSearchParams(request.postData() ?? ''));
        const now = Math.floor(Date.now() / 1000);
        const idToken = [
          b64({ alg: 'none', typ: 'JWT' }),
          b64({ iss: IDP, sub: 'user-1', aud: 'e2e-client', iat: now, exp: now + 3600, nonce }),
          'sig',
        ].join('.');
        return route.fulfill({
          headers: CORS,
          json: {
            access_token: opts.accessToken,
            token_type: 'Bearer',
            expires_in: 3600,
            id_token: idToken,
            scope: 'openid profile',
          },
        });
      }
      case '/logout':
        state.logoutRequests += 1;
        loggedOut = true;
        return route.fulfill({
          status: 302,
          headers: { location: url.searchParams.get('post_logout_redirect_uri') ?? APP },
        });
      default:
        return route.fulfill({ status: 404, headers: CORS, body: '' });
    }
  });
  return state;
}

const storageDump = (page: Page) =>
  page.evaluate(() => JSON.stringify({ ...window.localStorage, ...window.sessionStorage }));

test('signs in with Authorization Code + PKCE and returns to the page that was asked for', async ({
  page,
}) => {
  const idp = await fakeIdp(page, { accessToken: 'dev.admin' });

  await page.goto('/history'); // not signed in: straight to the provider, then back here
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
  await expect(page).toHaveURL(`${APP}/history`); // code and state are gone from the URL

  // PKCE, properly: S256 challenge on the way out, matching verifier on the way back.
  const authorize = idp.authorizeUrls[0]?.searchParams;
  expect(authorize?.get('response_type')).toBe('code');
  expect(authorize?.get('client_id')).toBe('e2e-client');
  expect(authorize?.get('redirect_uri')).toBe(`${APP}/auth/callback`);
  expect(authorize?.get('scope')).toContain('openid');
  expect(authorize?.get('code_challenge_method')).toBe('S256');
  const verifier = idp.tokenBodies[0]?.get('code_verifier') ?? '';
  expect(verifier.length).toBeGreaterThanOrEqual(43);
  expect(createHash('sha256').update(verifier).digest('base64url')).toBe(
    authorize?.get('code_challenge'),
  );
  expect(idp.tokenBodies[0]?.get('code')).toBe('fake-auth-code');
  expect(idp.tokenBodies[0]?.get('client_secret')).toBeNull(); // public client

  // The API was called with the issued token (the mock only answers valid ones), role-aware.
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  // Tokens are in memory only; the PKCE transaction state is gone once the callback is done.
  const dump = await storageDump(page);
  expect(dump).toBe('{}');
  expect(dump).not.toContain('dev.admin');
});

test('signing out clears the app and ends the provider session', async ({ page }) => {
  const idp = await fakeIdp(page, { accessToken: 'dev.advocate' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Identity provider login' })).toBeVisible();
  expect(idp.logoutRequests).toBe(1);
  expect(await storageDump(page)).toBe('{}');
});

test('a token the API rejects ends the session instead of showing broken screens', async ({
  page,
}) => {
  await fakeIdp(page, { accessToken: 'token-the-api-rejects' });
  await page.goto('/');
  await expect(page.getByText('Your session has ended')).toBeVisible();
  await expect(page.getByRole('link', { name: 'History' })).toHaveCount(0); // app removed from the page
  await expect(page.getByRole('button', { name: 'Sign in again' })).toBeVisible();
});
