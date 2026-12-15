import { DestroyRef, Injectable, inject, isDevMode, signal } from '@angular/core';
import { IDENTITY_CLIENT } from './identity-client';

const returnKey = 'pilot-flow.return-url';
export function safeReturnUrl(value: string | null): string {
  return value?.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/login') &&
    !value.includes('\\')
    ? value
    : '/connection';
}

/** Keycloak owns passwords and the persistent SSO cookie. Tokens remain in memory. */
@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly identity = inject(IDENTITY_CLIENT);
  readonly authenticated = signal(false);
  readonly canEditScoring = signal(false);
  readonly ready = signal(false);
  readonly problem = signal('');
  private initialization?: Promise<void>;
  private renewing?: Promise<string>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private loggingOut = false;
  private generation = 0;

  constructor() {
    // Remove tokens saved by the former password-grant implementation.
    sessionStorage.removeItem('pilot-flow.session');
    this.identity.onAuthSuccess = () => this.sync();
    this.identity.onAuthRefreshSuccess = () => this.sync();
    this.identity.onAuthLogout = () => {
      this.authenticated.set(false);
      this.canEditScoring.set(false);
      if (!this.loggingOut) this.problem.set('Сессия завершена. Войдите снова.');
    };
    this.identity.onTokenExpired = () => {
      void this.renew(-1).catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible' && this.authenticated()) {
        void this.renew(30).catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      ++this.generation;
      clearTimeout(this.retryTimer);
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  initialize(): Promise<void> {
    this.initialization ??= this.initializeIdentity();
    return this.initialization;
  }

  async login(returnUrl: string | null = null): Promise<void> {
    this.loggingOut = false;
    this.problem.set('');
    sessionStorage.setItem(
      returnKey,
      safeReturnUrl(returnUrl ?? sessionStorage.getItem(returnKey)),
    );
    await this.identity.login({ redirectUri: this.callbackUrl() });
  }

  returnUrl(): string {
    const target = safeReturnUrl(sessionStorage.getItem(returnKey));
    sessionStorage.removeItem(returnKey);
    return target;
  }

  async accessToken(): Promise<string> {
    await this.initialize();
    if (!this.authenticated()) throw new Error('Войдите в свою учётную запись.');
    return this.renew(30);
  }

  async refreshAfterRejection(previousToken: string): Promise<string> {
    if (this.identity.token && this.identity.token !== previousToken) return this.identity.token;
    return this.renew(-1);
  }

  requireLogin(): void {
    ++this.generation;
    this.identity.clearToken();
    this.authenticated.set(false);
    this.canEditScoring.set(false);
    this.problem.set('Сервер не принял сессию. Войдите снова.');
  }

  async logout(): Promise<void> {
    ++this.generation;
    this.loggingOut = true;
    clearTimeout(this.retryTimer);
    sessionStorage.removeItem('pilot-flow.analysis');
    sessionStorage.removeItem(returnKey);
    this.authenticated.set(false);
    this.canEditScoring.set(false);
    await this.identity.logout({ redirectUri: new URL('login', document.baseURI).href });
  }

  private async initializeIdentity(): Promise<void> {
    const appBase = new URL(document.baseURI).pathname.replace(/\/$/, '');
    const path = location.pathname.startsWith(appBase + '/')
      ? location.pathname.slice(appBase.length)
      : '/';
    const current = path + location.search + location.hash;
    const requested = new URLSearchParams(location.search).get('returnUrl');
    if (path === '/login' && requested) {
      sessionStorage.setItem(returnKey, safeReturnUrl(requested));
    } else if (!current.startsWith('/login') && current !== '/') {
      sessionStorage.setItem(returnKey, safeReturnUrl(current));
    }
    try {
      await this.identity.init({
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        responseMode: 'query',
        redirectUri: this.callbackUrl(),
        checkLoginIframe: false,
        // A top-level SSO check also works when the browser blocks third-party cookies.
        enableLogging: isDevMode(),
      });
      this.sync();
    } catch (error) {
      console.warn('Не удалось инициализировать SSO.', error);
      this.problem.set(
        'Не удалось подключиться к серверу входа. Проверьте сеть и обновите страницу.',
      );
    } finally {
      this.ready.set(true);
    }
  }

  private renew(minValidity: number): Promise<string> {
    const generation = this.generation;
    this.renewing ??= this.identity
      .updateToken(minValidity)
      .then(() => {
        if (generation !== this.generation) throw new Error('Сессия завершена.');
        if (!this.identity.token) throw new Error('Сессия истекла.');
        this.sync();
        return this.identity.token;
      })
      .catch(() => {
        if (generation !== this.generation) throw new Error('Сессия завершена.');
        this.authenticated.set(!!this.identity.authenticated);
        this.problem.set(
          this.identity.authenticated
            ? 'Не удалось продлить сессию. Проверьте подключение к сети.'
            : 'Сессия завершена. Войдите снова.',
        );
        if (this.identity.authenticated) {
          clearTimeout(this.retryTimer);
          this.retryTimer = setTimeout(() => {
            void this.renew(-1).catch(() => undefined);
          }, 10_000);
        }
        throw new Error(this.problem());
      })
      .finally(() => {
        this.renewing = undefined;
      });
    return this.renewing;
  }

  private sync(): void {
    if (this.loggingOut) return;
    this.authenticated.set(!!this.identity.authenticated);
    this.canEditScoring.set(
      !!this.identity.authenticated &&
        this.identity.resourceAccess?.['pilot-flow-api']?.roles.includes('scoring-admin') === true,
    );
    if (this.identity.authenticated) {
      this.problem.set('');
      clearTimeout(this.retryTimer);
    }
  }
  private callbackUrl(): string {
    return new URL('login/callback', document.baseURI).href;
  }
}
