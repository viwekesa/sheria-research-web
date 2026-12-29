import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from 'oidc-client-ts';
import { CALLBACK_PATH, safeReturnTo, type AuthConfig } from './config';
import type { OidcClient } from './oidc';
import { onUnauthorized, setToken } from './token';

export type AuthStatus =
  | 'loading' // working out whether we have a session
  | 'redirecting' // leaving for the provider
  | 'authenticated'
  | 'expired' // had a session; the token was rejected or could not be renewed
  | 'signed_out'
  | 'error' // sign-in failed
  | 'misconfigured';

export interface AuthState {
  mode: 'stub' | 'oidc';
  status: AuthStatus;
  /** Path to return to after the callback (already sanitised). */
  returnTo: string | null;
  missingConfig: string[];
  signIn: () => void;
  signOut: () => void;
}

// Without a provider (unit tests, dev stub) the app behaves as signed in.
const STUB: AuthState = {
  mode: 'stub',
  status: 'authenticated',
  returnTo: null,
  missingConfig: [],
  signIn: () => undefined,
  signOut: () => undefined,
};

const AuthContext = createContext<AuthState>(STUB);
export const useAuth = () => useContext(AuthContext);

/** Rendered by the app only when `config.mode` is not `stub`. */
export function AuthProvider({
  config,
  client,
  children,
}: {
  config: AuthConfig;
  /** Required in `oidc` mode. */
  client?: OidcClient | undefined;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const onCallback = typeof window !== 'undefined' && window.location.pathname === CALLBACK_PATH;
  const [status, setStatus] = useState<AuthStatus>(
    config.mode === 'misconfigured' ? 'misconfigured' : 'loading',
  );
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const started = useRef(false);

  /** Forget everything held in memory: the token and every cached question, note and judgment. */
  const wipe = useCallback(() => {
    setToken(null);
    queryClient.clear();
  }, [queryClient]);

  const signIn = useCallback(() => {
    if (!client) return;
    setStatus('redirecting');
    client
      .signinRedirect({ state: { returnTo: safeReturnTo(window.location.pathname) } })
      .catch(() => setStatus('error'));
  }, [client]);

  const signOut = useCallback(() => {
    wipe();
    if (!client) return;
    setStatus('signed_out');
    // Not every provider supports end-session; either way the local session is already gone.
    client.signoutRedirect().catch(() => client.removeUser().catch(() => undefined));
  }, [client, wipe]);

  // Startup: complete the callback, or reuse an in-memory session, or go to the provider.
  useEffect(() => {
    if (!client || started.current) return;
    started.current = true;

    if (onCallback) {
      client
        .signinRedirectCallback()
        .then((user) => {
          setToken(user.access_token);
          setReturnTo(safeReturnTo((user.state as { returnTo?: unknown } | undefined)?.returnTo));
          setStatus('authenticated');
        })
        .catch(() => setStatus('error'));
      return;
    }

    client
      .getUser()
      .then((user) => {
        if (user && !user.expired) {
          setToken(user.access_token);
          setStatus('authenticated');
        } else {
          signIn();
        }
      })
      .catch(() => setStatus('error'));
  }, [client, onCallback, signIn]);

  // Keep the token fresh, and treat a failed renewal or a rejected token as the end of the session.
  useEffect(() => {
    if (!client) return;
    const loaded = (user: User) => setToken(user.access_token);
    const ended = () => {
      wipe();
      setStatus('expired');
      client.removeUser().catch(() => undefined);
    };
    client.events.addUserLoaded(loaded);
    client.events.addSilentRenewError(ended);
    client.events.addAccessTokenExpired(ended);
    const stop = onUnauthorized(ended);
    return () => {
      client.events.removeUserLoaded(loaded);
      client.events.removeSilentRenewError(ended);
      client.events.removeAccessTokenExpired(ended);
      stop();
    };
  }, [client, wipe]);

  const value = useMemo<AuthState>(
    () => ({
      mode: 'oidc',
      status,
      returnTo,
      missingConfig: config.mode === 'misconfigured' ? config.missing : [],
      signIn,
      signOut,
    }),
    [status, returnTo, config, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
