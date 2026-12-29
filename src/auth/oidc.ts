import { InMemoryWebStorage, UserManager, WebStorageStateStore, type User } from 'oidc-client-ts';
import type { AuthConfig } from './config';

/** The small slice of UserManager the app uses (so tests can substitute a fake). */
export interface OidcClient {
  getUser(): Promise<User | null>;
  signinRedirect(args?: { state?: unknown }): Promise<void>;
  signinRedirectCallback(): Promise<User>;
  signoutRedirect(): Promise<void>;
  removeUser(): Promise<void>;
  events: {
    addUserLoaded(cb: (user: User) => void): void;
    removeUserLoaded(cb: (user: User) => void): void;
    addSilentRenewError(cb: (error: Error) => void): void;
    removeSilentRenewError(cb: (error: Error) => void): void;
    addAccessTokenExpired(cb: () => void): void;
    removeAccessTokenExpired(cb: () => void): void;
  };
}

/**
 * Authorization Code + PKCE.
 *
 * Storage policy (CLAUDE.md rule 1): tokens and the user are kept in MEMORY ONLY. A page reload
 * therefore signs in again silently through the provider's own session.
 *
 * The one unavoidable exception: the redirect leaves the page, so the PKCE transaction state
 * (code verifier, state, nonce, and the path to return to) must survive it. That goes in
 * sessionStorage, is deleted when the callback completes, and holds no tokens and no research
 * content. This is the only file allowed to touch web storage (see noSensitiveStorage.test.ts).
 */
export function createOidcClient(config: Extract<AuthConfig, { mode: 'oidc' }>): OidcClient {
  return new UserManager({
    authority: config.authority,
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    post_logout_redirect_uri: config.postLogoutRedirectUri,
    response_type: 'code',
    scope: config.scope,
    loadUserInfo: false,
    automaticSilentRenew: true,
    userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
    stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    ...(config.audience ? { extraQueryParams: { audience: config.audience } } : {}),
  });
}
