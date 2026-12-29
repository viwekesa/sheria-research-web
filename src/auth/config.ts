export type AuthConfig =
  | { mode: 'stub' }
  | {
      mode: 'oidc';
      authority: string;
      clientId: string;
      redirectUri: string;
      postLogoutRedirectUri: string;
      scope: string;
      audience: string | undefined;
    }
  | { mode: 'misconfigured'; missing: string[] };

export const CALLBACK_PATH = '/auth/callback';

interface Env {
  VITE_APP_ENV?: string | undefined;
  VITE_AUTH?: string | undefined;
  VITE_OIDC_AUTHORITY?: string | undefined;
  VITE_OIDC_CLIENT_ID?: string | undefined;
  VITE_OIDC_SCOPE?: string | undefined;
  VITE_OIDC_AUDIENCE?: string | undefined;
}

/**
 * The dev token stub is only possible when VITE_APP_ENV=dev (and VITE_AUTH is not `oidc`).
 * Everything else uses OIDC (Authorization Code + PKCE); missing settings are reported, never
 * silently downgraded to the stub.
 */
export function readAuthConfig(env: Env, origin: string): AuthConfig {
  if (env.VITE_APP_ENV === 'dev' && env.VITE_AUTH !== 'oidc') return { mode: 'stub' };

  const missing = [
    ['VITE_OIDC_AUTHORITY', env.VITE_OIDC_AUTHORITY],
    ['VITE_OIDC_CLIENT_ID', env.VITE_OIDC_CLIENT_ID],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name as string);
  if (missing.length > 0) return { mode: 'misconfigured', missing };

  return {
    mode: 'oidc',
    authority: env.VITE_OIDC_AUTHORITY as string,
    clientId: env.VITE_OIDC_CLIENT_ID as string,
    redirectUri: `${origin}${CALLBACK_PATH}`,
    postLogoutRedirectUri: origin,
    scope: env.VITE_OIDC_SCOPE ?? 'openid profile',
    audience: env.VITE_OIDC_AUDIENCE,
  };
}

/** Only same-origin absolute paths, never the callback itself (blocks open redirects and loops). */
export function safeReturnTo(path: unknown): string {
  if (typeof path !== 'string') return '/';
  if (!/^\/(?!\/)[^\\]*$/.test(path)) return '/';
  if (path.startsWith(CALLBACK_PATH)) return '/';
  return path;
}
