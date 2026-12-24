import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { AuthSession } from './session';
import { PilotApi, ApiError } from './api';

describe('Pilot API transport', () => {
  let api: PilotApi;
  let http: HttpTestingController;
  let session: {
    authenticated: ReturnType<typeof signal<boolean>>;
    accessToken: ReturnType<typeof vi.fn>;
    refreshAfterRejection: ReturnType<typeof vi.fn>;
    requireLogin: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    sessionStorage.clear();
    session = {
      authenticated: signal(true),
      accessToken: vi.fn(async () => 'test'),
      refreshAfterRejection: vi.fn(async () => 'renewed'),
      requireLogin: vi.fn(),
    };
    session.requireLogin.mockImplementation(() => session.authenticated.set(false));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: session },
      ],
    });
    api = TestBed.inject(PilotApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('не скачивает HTML под видом PDF', async () => {
    const result = api.download('/export', 'test.pdf');
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/export').flush(new Blob(['<html>']));
    await expect(result).rejects.toThrow('Сервер не вернул PDF');
  });
  it('показывает причину ошибки подготовки PDF', async () => {
    const result = api.download('/export', 'test.pdf');
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne('/api/v1/export')
      .flush(new Blob([JSON.stringify({ detail: 'Выберите поток' })]), {
        status: 422,
        statusText: 'Ошибка',
      });
    await expect(result).rejects.toThrow('Выберите поток');
  });
  it('sends authentication and the captured revision without converting decimal strings', async () => {
    session.accessToken.mockResolvedValue('local-test-token');
    const body = { revenue: '999999999999999999.123456', rawMaterialCost: null };
    const request = api.write('PUT', '/analyses/a/versions/v/products/p', body, '"v:v:r:7"');
    await new Promise((resolve) => setTimeout(resolve, 0));
    const pending = http.expectOne('/api/v1/analyses/a/versions/v/products/p');
    expect(pending.request.headers.get('Authorization')).toBe('Bearer local-test-token');
    expect(pending.request.headers.get('If-Match')).toBe('"v:v:r:7"');
    expect(pending.request.body).toEqual(body);
    pending.flush(body, { headers: { ETag: '"v:v:r:8"' } });
    expect(await request).toEqual({ data: body, etag: '"v:v:r:8"' });
  });
  it('does not retry a stale mutation and preserves the server issues', async () => {
    const request = api.write('PUT', '/analyses/a/versions/v', {}, '"v:v:r:1"');
    const result = expect(request).rejects.toMatchObject({
      status: 412,
      code: 'REVISION_CONFLICT',
      traceId: 'trace-test',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne('/api/v1/analyses/a/versions/v')
      .flush(
        { code: 'REVISION_CONFLICT', traceId: 'trace-test', issues: [] },
        { status: 412, statusText: 'Precondition Failed' },
      );
    await result;
    http.expectNone('/api/v1/analyses/a/versions/v');
  });
  it('retries a 401 with the renewed token while preserving the original body and ETag', async () => {
    const path = '/api/v1/analyses/a/versions/v/products/p';
    const body = { revenue: '1000000.123456' };
    const request = api.write('PUT', '/analyses/a/versions/v/products/p', body, '"r:7"');
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne(path).flush({}, { status: 401, statusText: 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const retry = http.expectOne(path);
    expect(session.refreshAfterRejection).toHaveBeenCalledWith('test');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer renewed');
    expect(retry.request.headers.get('If-Match')).toBe('"r:7"');
    expect(retry.request.body).toEqual(body);
    retry.flush(body, { headers: { ETag: '"r:8"' } });
    expect(await request).toEqual({ data: body, etag: '"r:8"' });
    expect(session.requireLogin).not.toHaveBeenCalled();
  });
  it('refuses writes before a version ETag has been read', async () => {
    await expect(api.write('PUT', '/analyses/a/versions/v', {})).rejects.toBeInstanceOf(ApiError);
    http.expectNone('/api/v1/analyses/a/versions/v');
  });
  it('requires authentication and never reads fixture data', async () => {
    session.accessToken.mockRejectedValue(new Error('Войдите в учётную запись'));
    await expect(api.get('/me')).rejects.toThrow('Войдите');
    http.expectNone('/demo-responses.json');
    http.expectNone('/api/v1/me');
  });
  it('reads every catalog page and rejects mixed revisions', async () => {
    const request = api.all('/analyses/a/versions/v/products');
    await new Promise((resolve) => setTimeout(resolve, 0));
    http
      .expectOne('/api/v1/analyses/a/versions/v/products?offset=0&limit=1000')
      .flush({ items: [{ id: 'one' }], total: 2 }, { headers: { ETag: '"r:1"' } });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const result = expect(request).rejects.toMatchObject({ status: 412 });
    http
      .expectOne('/api/v1/analyses/a/versions/v/products?offset=1&limit=1000')
      .flush({ items: [{ id: 'two' }], total: 2 }, { headers: { ETag: '"r:2"' } });
    await result;
  });
  it('retries a rejected token once and then keeps API failures visible instead of replacing them with demo responses', async () => {
    const request = api.get('/me');
    const result = expect(request).rejects.toMatchObject({ status: 401 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    await result;
    expect(session.requireLogin).toHaveBeenCalledOnce();
    http.expectNone('/demo-responses.json');
  });
});
