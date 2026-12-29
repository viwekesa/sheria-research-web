/**
 * In-memory bearer token. Never persisted (CLAUDE.md rule 1 / no web storage).
 *
 * Dev stub (VITE_APP_ENV=dev only): the token is `dev.<role>`; pick the role with `?role=admin`
 * in the URL. The real OIDC (Authorization Code + PKCE) integration replaces this in slice 6.
 */
export type DevRole = 'advocate' | 'admin' | 'compliance';

let token: string | null = null;

export function getToken(): string | null {
  return token;
}

export function setToken(next: string | null): void {
  token = next;
}

export function initDevToken(search: string): void {
  if (import.meta.env.VITE_APP_ENV !== 'dev') return;
  const requested = new URLSearchParams(search).get('role');
  const role: DevRole =
    requested === 'admin' || requested === 'compliance' ? requested : 'advocate';
  setToken(`dev.${role}`);
}
