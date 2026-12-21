import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthSession, safeReturnUrl } from './session';
import { IDENTITY_CLIENT } from './identity-client';

function identityClient() {
  const client = {
    authenticated: false,
    token: '',
    resourceAccess: {} as Record<string, { roles: string[] }>,
    init: vi.fn(async (_options?: unknown) => false),
    login: vi.fn(async (_options?: unknown) => undefined),
    logout: vi.fn(async (_options?: unknown) => undefined),
    updateToken: vi.fn(async (_validity?: number) => false),
    clearToken: vi.fn(),
    onAuthSuccess: undefined as (() => void) | undefined,
    onAuthRefreshSuccess: undefined as (() => void) | undefined,
    onAuthLogout: undefined as (() => void) | undefined,
    onTokenExpired: undefined as (() => void) | undefined,
  };
  client.clearToken.mockImplementation(() => {
    client.token = '';
    client.authenticated = false;
    client.onAuthLogout?.();
  });
  return client;
}

describe('Keycloak SSO sessions', () => {
  let identity: ReturnType<typeof identityClient>;
  let session: AuthSession;
  beforeEach(() => {
    sessionStorage.clear();
    identity = identityClient();
    TestBed.configureTestingModule({
      providers: [{ provide: IDENTITY_CLIENT, useValue: identity }],
    });
    session = TestBed.inject(AuthSession);
  });
  afterEach(() => vi.useRealTimers());

  async function signedIn(): Promise<void> {
    identity.authenticated = true;
    identity.token = 'access';
    identity.init.mockResolvedValue(true);
    await session.initialize();
  }
  it('honors only the scoring-admin client role and updates access on token renewal', async () => {
    identity.resourceAccess['another-client'] = { roles: ['scoring-admin'] };
    await signedIn();
    expect(session.canEditScoring()).toBe(false);
    identity.resourceAccess['pilot-flow-api'] = { roles: ['scoring-admin'] };
    identity.onAuthRefreshSuccess?.();
    expect(session.canEditScoring()).toBe(true);
    identity.resourceAccess['pilot-flow-api'] = { roles: [] };
    identity.onAuthRefreshSuccess?.();
    expect(session.canEditScoring()).toBe(false);
  });
  it('uses Authorization Code with S256 and restores an existing SSO session', async () => {
    await signedIn();
    expect(identity.init).toHaveBeenCalledWith(
      expect.objectContaining({ onLoad: 'check-sso', pkceMethod: 'S256', responseMode: 'query' }),
    );
    expect(session.authenticated()).toBe(true);
    expect(sessionStorage.getItem('pilot-flow.session')).toBeNull();
  });
  it('redirects login to Keycloak without receiving or storing a password', async () => {
    await session.initialize();
    await session.login('/comparison');
    expect(identity.login).toHaveBeenCalledWith({
      redirectUri: expect.stringMatching(/\/login\/callback$/),
    });
    expect(session.returnUrl()).toBe('/comparison');
    expect(sessionStorage.getItem('pilot-flow.session')).toBeNull();
  });
  it('preserves the protected destination through an anonymous SSO callback', async () => {
    sessionStorage.setItem('pilot-flow.return-url', '/operations');
    await session.initialize();
    await session.login();
    expect(session.returnUrl()).toBe('/operations');
  });
  it('keeps the admin destination and uses prefixed Keycloak callbacks behind a shared gateway', async () => {
    const previousUrl = location.href;
    const base = document.createElement('base');
    base.href = '/pilot-flow/';
    document.head.prepend(base);
    history.replaceState(null, '', '/pilot-flow/admin/scoring');
    try {
      await signedIn();
      await session.login();
      expect(identity.login).toHaveBeenCalledWith({
        redirectUri: new URL('/pilot-flow/login/callback', location.origin).href,
      });
      expect(session.returnUrl()).toBe('/admin/scoring');
      await session.logout();
      expect(identity.logout).toHaveBeenCalledWith({
        redirectUri: new URL('/pilot-flow/login', location.origin).href,
      });
    } finally {
      base.remove();
      history.replaceState(null, '', previousUrl);
    }
  });
  it('shares one token update across parallel API requests', async () => {
    await signedIn();
    let complete!: () => void;
    identity.updateToken.mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = () => {
            identity.token = 'renewed';
            resolve(true);
          };
        }),
    );
    const first = session.accessToken();
    const second = session.accessToken();
    await Promise.resolve();
    expect(identity.updateToken).toHaveBeenCalledTimes(1);
    complete();
    expect(await Promise.all([first, second])).toEqual(['renewed', 'renewed']);
  });
  it('automatically renews a token when Keycloak reports expiry', async () => {
    await signedIn();
    identity.updateToken.mockImplementation(async () => {
      identity.token = 'automatic';
      return true;
    });
    identity.onTokenExpired?.();
    await Promise.resolve();
    await Promise.resolve();
    expect(identity.updateToken).toHaveBeenCalledWith(-1);
    expect(await session.accessToken()).toBe('automatic');
  });
  it('requires login when the provider rejects the refresh session', async () => {
    await signedIn();
    identity.updateToken.mockImplementation(async () => {
      identity.clearToken();
      throw new Error('invalid_grant');
    });
    await expect(session.accessToken()).rejects.toThrow('Войдите снова');
    expect(session.authenticated()).toBe(false);
  });
  it('keeps the session during a network failure and retries token renewal', async () => {
    vi.useFakeTimers();
    await signedIn();
    identity.updateToken.mockRejectedValueOnce(new Error('Network unavailable'));
    await expect(session.accessToken()).rejects.toThrow('Проверьте подключение');
    expect(session.authenticated()).toBe(true);
    identity.updateToken.mockResolvedValue(true);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(identity.updateToken).toHaveBeenCalledTimes(2);
    expect(session.problem()).toBe('');
  });
  it('signs out through Keycloak and removes the selected analysis', async () => {
    await signedIn();
    sessionStorage.setItem('pilot-flow.analysis', 'old-analysis');
    await session.logout();
    expect(identity.logout).toHaveBeenCalledWith({
      redirectUri: expect.stringMatching(/\/login$/),
    });
    expect(session.authenticated()).toBe(false);
    expect(sessionStorage.getItem('pilot-flow.analysis')).toBeNull();
  });
  it('does not restore authentication from a refresh completed after logout', async () => {
    await signedIn();
    let complete!: () => void;
    identity.updateToken.mockImplementation(
      () =>
        new Promise((resolve) => {
          complete = () => {
            identity.token = 'late-token';
            identity.onAuthRefreshSuccess?.();
            resolve(true);
          };
        }),
    );
    const request = session.accessToken();
    const rejection = expect(request).rejects.toThrow('Сессия завершена');
    await Promise.resolve();
    await session.logout();
    complete();
    await rejection;
    expect(session.authenticated()).toBe(false);
  });
  it('rejects external and callback return URLs', () => {
    expect(safeReturnUrl('https://outside.example')).toBe('/connection');
    expect(safeReturnUrl('//outside.example')).toBe('/connection');
    expect(safeReturnUrl('/\\outside.example')).toBe('/connection');
    expect(safeReturnUrl('/login/callback?code=secret')).toBe('/connection');
    expect(safeReturnUrl('/products/one')).toBe('/products/one');
  });
});
