import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { PilotApi, ApiError } from './api';

describe('Pilot API transport', () => {
  let api: PilotApi;
  let http: HttpTestingController;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(PilotApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('sends authentication and the captured revision without converting decimal strings', async () => {
    api.connect('Bearer local-test-token');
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
    api.connect('test');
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
  it('refuses writes before a version ETag has been read', async () => {
    api.connect('test');
    await expect(api.write('PUT', '/analyses/a/versions/v', {})).rejects.toBeInstanceOf(ApiError);
    http.expectNone('/api/v1/analyses/a/versions/v');
  });
  it('requires authentication and never reads fixture data', async () => {
    await expect(api.get('/me')).rejects.toThrow('Войдите');
    http.expectNone('/demo-responses.json');
    http.expectNone('/api/v1/me');
  });
  it('reads every catalog page and rejects mixed revisions', async () => {
    api.connect('test');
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
  it('keeps API failures visible instead of replacing them with demo responses', async () => {
    api.connect('expired');
    const request = api.get('/me');
    const result = expect(request).rejects.toMatchObject({ status: 401 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    http.expectOne('/api/v1/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    await result;
    expect(api.session.authenticated()).toBe(true);
    http.expectNone('/demo-responses.json');
  });
});
