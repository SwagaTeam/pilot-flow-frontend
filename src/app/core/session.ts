import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from './config';

interface Tokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

interface Session {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

const storageKey = 'pilot-flow.session';

/** Per-tab session. Passwords never enter storage; refreshes are shared by concurrent reads. */
@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);
  private session = this.restore();
  readonly authenticated = signal(!!this.session);
  private generation = 0;
  private refresh?: Promise<string>;

  async login(username: string, password: string): Promise<void> {
    ++this.generation;
    await this.exchange({ grant_type: 'password', username, password });
  }

  connect(token: string): void {
    ++this.generation;
    this.remember({ accessToken: token.trim().replace(/^Bearer\s+/i, ''), expiresAt: Infinity });
  }

  async accessToken(): Promise<string> {
    if (!this.session) throw new Error('Войдите в свою учётную запись.');
    if (this.session.expiresAt > Date.now() + 30_000) return this.session.accessToken;
    if (!this.session.refreshToken) {
      this.logout();
      throw new Error('Срок действия сессии истёк. Войдите повторно.');
    }
    this.refresh ??= this.exchange({
      grant_type: 'refresh_token',
      refresh_token: this.session.refreshToken,
    }).finally(() => {
      this.refresh = undefined;
    });
    return this.refresh;
  }

  logout(): void {
    ++this.generation;
    this.session = null;
    this.authenticated.set(false);
    sessionStorage.removeItem(storageKey);
    sessionStorage.removeItem('pilot-flow.analysis');
  }

  private async exchange(fields: Record<string, string>): Promise<string> {
    const generation = this.generation;
    try {
      const body = new HttpParams({ fromObject: { client_id: this.config.clientId, ...fields } });
      const tokens = await firstValueFrom(
        this.http.post<Tokens>(`${this.config.issuerUrl}/protocol/openid-connect/token`, body),
      );
      if (generation !== this.generation) throw new Error('Вход отменён.');
      this.remember({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
      });
      return tokens.access_token;
    } catch (error) {
      if (fields['grant_type'] === 'refresh_token' && generation === this.generation) this.logout();
      if (error instanceof HttpErrorResponse && error.status === 400) {
        throw new Error('Не удалось войти. Проверьте имя пользователя и пароль.');
      }
      throw new Error('Сервер авторизации недоступен. Повторите вход позже.');
    }
  }

  private remember(session: Session): void {
    this.session = session;
    this.authenticated.set(true);
    sessionStorage.setItem(storageKey, JSON.stringify(session));
  }

  private restore(): Session | null {
    try {
      const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as Session | null;
      if (!value?.accessToken) return null;
      return { ...value, expiresAt: value.expiresAt ?? Infinity };
    } catch {
      return null;
    }
  }
}
