import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from './session';
import { APP_CONFIG } from './config';
import { Issue, Problem } from './models';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
    readonly issues: Issue[] = [],
    readonly code = '',
    readonly traceId = '',
  ) {
    super(message);
  }
}
export interface ApiResult<T> {
  data: T;
  etag: string | null;
}

@Injectable({ providedIn: 'root' })
export class PilotApi {
  private readonly http = inject(HttpClient);
  readonly session = inject(AuthSession);
  private readonly config = inject(APP_CONFIG);

  private headers(token: string, etag?: string): HttpHeaders {
    let headers = new HttpHeaders({ Authorization: `Bearer ${token}` });
    if (etag) headers = headers.set('If-Match', etag);
    return headers;
  }

  private async withSession<T>(send: (token: string) => Promise<T>): Promise<T> {
    const token = await this.session.accessToken();
    try {
      return await send(token);
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
      // Authentication rejected the request before any business operation ran.
      const renewed = await this.session.refreshAfterRejection(token);
      try {
        return await send(renewed);
      } catch (retryError) {
        if (retryError instanceof HttpErrorResponse && retryError.status === 401)
          this.session.requireLogin();
        throw retryError;
      }
    }
  }

  /** Fetch all server pages, rejecting revisions mixed by concurrent changes. */
  async all<T>(path: string): Promise<ApiResult<T[]>> {
    const items: T[] = [];
    let offset = 0;
    let revision: string | null = null;
    while (true) {
      const separator = path.includes('?') ? '&' : '?';
      const page = await this.get<{ items: T[]; total: number }>(
        `${path}${separator}offset=${offset}&limit=1000`,
      );
      if (revision && page.etag && revision !== page.etag)
        throw new ApiError('Каталог изменился во время загрузки. Повторите чтение.', 412);
      revision ??= page.etag;
      items.push(...page.data.items);
      if (items.length >= page.data.total) return { data: items, etag: revision };
      if (!page.data.items.length) throw new ApiError('Сервер вернул неполную страницу каталога.');
      offset += page.data.items.length;
    }
  }

  async get<T>(path: string): Promise<ApiResult<T>> {
    try {
      const response = await this.withSession((token) =>
        firstValueFrom(
          this.http.get<T>(`${this.config.apiBaseUrl}${path}`, {
            headers: this.headers(token),
            observe: 'response',
          }),
        ),
      );
      return { data: response.body as T, etag: response.headers.get('ETag') };
    } catch (error) {
      throw this.error(error);
    }
  }

  async write<T>(
    method: 'POST' | 'PUT' | 'DELETE',
    path: string,
    body: unknown,
    etag?: string,
  ): Promise<ApiResult<T>> {
    if (path.includes('/versions/') && !etag) {
      throw new ApiError('Не получена версия данных. Обновите анализ перед сохранением.');
    }
    try {
      const response = await this.withSession((token) =>
        firstValueFrom(
          this.http.request<T>(method, `${this.config.apiBaseUrl}${path}`, {
            body,
            headers: this.headers(token, etag),
            observe: 'response',
          }),
        ),
      );
      return { data: response.body as T, etag: response.headers.get('ETag') };
    } catch (error) {
      throw this.error(error);
    }
  }

  async download(path: string, filename: string): Promise<void> {
    try {
      const blob = await this.withSession((token) =>
        firstValueFrom(
          this.http.get(`${this.config.apiBaseUrl}${path}`, {
            headers: this.headers(token),
            responseType: 'blob',
          }),
        ),
      );
      if ((await this.readBlob(blob.slice(0, 5))) !== '%PDF-')
        throw new ApiError('Сервер не вернул PDF. Проверьте готовность документов.');
      const url = URL.createObjectURL(blob);
      const downloadLink = document.createElement('a');
      downloadLink.href = url;
      downloadLink.download = filename;
      document.body.append(downloadLink);
      try {
        downloadLink.click();
      } finally {
        downloadLink.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
        const problem = await this.readBlob(error.error)
          .then((text) => JSON.parse(text))
          .catch(() => null);
        throw this.error(new HttpErrorResponse({ status: error.status, error: problem }));
      }
      throw this.error(error);
    }
  }

  private readBlob(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new ApiError('Не удалось прочитать ответ сервера.'));
      reader.readAsText(blob);
    });
  }

  private error(error: unknown): ApiError {
    if (!(error instanceof HttpErrorResponse)) {
      return new ApiError(error instanceof Error ? error.message : 'Не удалось выполнить запрос.');
    }
    const problem = error.error as Partial<Problem> | null;
    return new ApiError(
      this.errorMessage(error.status, problem?.detail),
      error.status,
      problem?.issues ?? [],
      problem?.code ?? '',
      problem?.traceId ?? '',
    );
  }

  private errorMessage(status: number, detail?: string): string {
    switch (status) {
      case 412:
        return 'Данные изменились в другой сессии. Ваши поля сохранены на экране. Скопируйте изменения и перечитайте анализ перед повторным сохранением.';
      case 401:
        return 'Сессия завершена. Войдите в систему снова.';
      case 0:
      case 502:
      case 504:
        return 'Не удалось связаться с сервером. Проверьте подключение к сети и повторите попытку. Если ошибка повторяется, обратитесь к администратору.';
      default:
        return detail || 'Запрос не выполнен. Попробуйте ещё раз.';
    }
  }
}
