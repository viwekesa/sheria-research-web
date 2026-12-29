import { QueryClient } from '@tanstack/react-query';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'oidc-client-ts';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { Providers } from '@/app/Providers';
import { routes } from '@/app/router';
import { AuthGate } from './AuthGate';
import { AuthProvider } from './AuthProvider';
import type { AuthConfig } from './config';
import type { OidcClient } from './oidc';
import { getToken, notifyUnauthorized, setToken } from './token';

const CONFIG: AuthConfig = {
  mode: 'oidc',
  authority: 'https://idp.example.test',
  clientId: 'web',
  redirectUri: 'http://localhost:3000/auth/callback',
  postLogoutRedirectUri: 'http://localhost:3000',
  scope: 'openid profile',
  audience: undefined,
};

const user = (over: Partial<User> = {}) =>
  ({ access_token: 'dev.advocate', expired: false, state: undefined, ...over }) as unknown as User;

function fakeClient(over: Partial<OidcClient> = {}) {
  const handlers = {
    loaded: new Set<(u: User) => void>(),
    renewError: new Set<(e: Error) => void>(),
    expired: new Set<() => void>(),
  };
  const client: OidcClient = {
    getUser: vi.fn(async () => null),
    signinRedirect: vi.fn(async () => undefined),
    signinRedirectCallback: vi.fn(async () => user()),
    signoutRedirect: vi.fn(async () => undefined),
    removeUser: vi.fn(async () => undefined),
    events: {
      addUserLoaded: (cb) => handlers.loaded.add(cb),
      removeUserLoaded: (cb) => handlers.loaded.delete(cb),
      addSilentRenewError: (cb) => handlers.renewError.add(cb),
      removeSilentRenewError: (cb) => handlers.renewError.delete(cb),
      addAccessTokenExpired: (cb) => handlers.expired.add(cb),
      removeAccessTokenExpired: (cb) => handlers.expired.delete(cb),
    },
    ...over,
  };
  return { client, handlers };
}

function renderGate(client: OidcClient, qc = new QueryClient(), config: AuthConfig = CONFIG) {
  return render(
    <StrictMode>
      <Providers client={qc}>
        <AuthProvider config={config} client={client}>
          <AuthGate>
            <p>the app</p>
          </AuthGate>
        </AuthProvider>
      </Providers>
    </StrictMode>,
  );
}

afterEach(() => window.history.pushState({}, '', '/'));

describe('AuthProvider', () => {
  it('sends a signed-out visitor to the provider exactly once, remembering only the path', async () => {
    window.history.pushState({}, '', '/history?matter=secret');
    const { client } = fakeClient();
    renderGate(client);
    expect(await screen.findByText(/signing you in/i)).toBeInTheDocument();
    await waitFor(() => expect(client.signinRedirect).toHaveBeenCalledTimes(1)); // despite StrictMode
    expect(client.signinRedirect).toHaveBeenCalledWith({ state: { returnTo: '/history' } });
    expect(screen.queryByText('the app')).not.toBeInTheDocument();
  });

  it('reuses a valid in-memory session without redirecting, with the token in memory only', async () => {
    const { client } = fakeClient({ getUser: vi.fn(async () => user({ access_token: 'tok-1' })) });
    renderGate(client);
    expect(await screen.findByText('the app')).toBeInTheDocument();
    expect(getToken()).toBe('tok-1');
    expect(client.signinRedirect).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('treats an expired session as signed out', async () => {
    const { client } = fakeClient({ getUser: vi.fn(async () => user({ expired: true })) });
    renderGate(client);
    await waitFor(() => expect(client.signinRedirect).toHaveBeenCalledTimes(1));
    expect(getToken()).toBeNull();
  });

  it('shows a retry when the provider cannot be reached', async () => {
    const { client } = fakeClient({ signinRedirect: vi.fn().mockRejectedValue(new Error('down')) });
    renderGate(client);
    expect(await screen.findByText(/sign-in didn't complete/i)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: /try again/i }));
    expect(client.signinRedirect).toHaveBeenCalledTimes(2);
  });

  it('picks up renewed tokens', async () => {
    const { client, handlers } = fakeClient({
      getUser: vi.fn(async () => user({ access_token: 'old' })),
    });
    renderGate(client);
    await screen.findByText('the app');
    act(() => handlers.loaded.forEach((cb) => cb(user({ access_token: 'renewed' }))));
    expect(getToken()).toBe('renewed');
  });

  describe('when the session ends', () => {
    async function authenticated(over: Partial<OidcClient> = {}) {
      const qc = new QueryClient();
      qc.setQueryData(['run', 'r1'], { redacted_question: 'secret-ish question' });
      const fake = fakeClient({ getUser: vi.fn(async () => user()), ...over });
      renderGate(fake.client, qc);
      await screen.findByText('the app');
      return { ...fake, qc };
    }

    it('on a 401: clears the token and the cache, and removes the app from the screen', async () => {
      const { client, qc } = await authenticated();
      act(() => notifyUnauthorized());

      expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
      expect(screen.queryByText('the app')).not.toBeInTheDocument();
      expect(getToken()).toBeNull();
      expect(qc.getQueryData(['run', 'r1'])).toBeUndefined();
      expect(client.removeUser).toHaveBeenCalled();
    });

    it('when silent renewal fails', async () => {
      const { handlers, qc } = await authenticated();
      act(() => handlers.renewError.forEach((cb) => cb(new Error('renew'))));
      expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
      expect(qc.getQueryData(['run', 'r1'])).toBeUndefined();
    });

    it('when the access token expires', async () => {
      const { handlers } = await authenticated();
      act(() => handlers.expired.forEach((cb) => cb()));
      expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
    });

    it('lets the user sign in again', async () => {
      const { client } = await authenticated();
      act(() => notifyUnauthorized());
      await userEvent.setup().click(await screen.findByRole('button', { name: /sign in again/i }));
      expect(client.signinRedirect).toHaveBeenCalled();
    });
  });

  it('configuration problems are named, not hidden', () => {
    renderGate(fakeClient().client, new QueryClient(), {
      mode: 'misconfigured',
      missing: ['VITE_OIDC_AUTHORITY'],
    });
    expect(screen.getByText(/sign-in isn't configured/i)).toBeInTheDocument();
    expect(screen.getByText(/VITE_OIDC_AUTHORITY/)).toBeInTheDocument();
  });
});

describe('sign-in callback', () => {
  function renderCallback(client: OidcClient) {
    window.history.pushState({}, '', '/auth/callback?code=abc&state=xyz');
    const router = createMemoryRouter(routes, {
      initialEntries: ['/auth/callback?code=abc&state=xyz'],
    });
    return {
      router,
      ...render(
        <StrictMode>
          <Providers client={new QueryClient()}>
            <AuthProvider config={CONFIG} client={client}>
              <RouterProvider router={router} />
            </AuthProvider>
          </Providers>
        </StrictMode>,
      ),
    };
  }

  it('completes the exchange once, keeps the token in memory and returns to the saved page', async () => {
    const { client } = fakeClient({
      signinRedirectCallback: vi.fn(async () => user({ state: { returnTo: '/history' } })),
    });
    const { router } = renderCallback(client);

    expect(await screen.findByRole('heading', { name: 'History' })).toBeInTheDocument();
    expect(client.signinRedirectCallback).toHaveBeenCalledTimes(1);
    expect(router.state.location.pathname).toBe('/history');
    expect(router.state.location.search).toBe(''); // code and state are gone from the URL
    expect(getToken()).toBe('dev.advocate');
    expect(window.localStorage.length).toBe(0);
  });

  it('will not follow a hostile returnTo', async () => {
    const { client } = fakeClient({
      signinRedirectCallback: vi.fn(async () => user({ state: { returnTo: '//evil.test' } })),
    });
    const { router } = renderCallback(client);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('shows a retry, and does not loop, if the callback fails', async () => {
    const { client } = fakeClient({
      signinRedirectCallback: vi.fn().mockRejectedValue(new Error('bad state')),
    });
    renderCallback(client);
    expect(await screen.findByText(/sign-in didn't complete/i)).toBeInTheDocument();
    expect(client.signinRedirect).not.toHaveBeenCalled(); // only the user's click may retry
  });
});

describe('sign out', () => {
  async function signedIn(over: Partial<OidcClient> = {}) {
    setToken(null);
    const qc = new QueryClient();
    qc.setQueryData(['run', 'r1'], { note: 'a research note' });
    const fake = fakeClient({ getUser: vi.fn(async () => user()), ...over });
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(
      <Providers client={qc}>
        <AuthProvider config={CONFIG} client={fake.client}>
          <RouterProvider router={router} />
        </AuthProvider>
      </Providers>,
    );
    await userEvent.setup().click(await screen.findByRole('button', { name: /sign out/i }));
    return { ...fake, qc };
  }

  it('clears the token and every cached item, then asks the provider to end the session', async () => {
    const { client, qc } = await signedIn();
    expect(getToken()).toBeNull();
    expect(qc.getQueryData(['run', 'r1'])).toBeUndefined();
    expect(client.signoutRedirect).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/you've signed out/i)).toBeInTheDocument();
  });

  it('still ends the local session if the provider has no end-session endpoint', async () => {
    const { client } = await signedIn({
      signoutRedirect: vi.fn().mockRejectedValue(new Error('no endpoint')),
    });
    await waitFor(() => expect(client.removeUser).toHaveBeenCalled());
    expect(getToken()).toBeNull();
  });
});
