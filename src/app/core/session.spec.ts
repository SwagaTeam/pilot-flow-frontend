import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthSession } from './session';

const endpoint = '/auth/realms/pilot-flow/protocol/openid-connect/token';

describe('Authenticated sessions', () => {
  let session: AuthSession;
  let http: HttpTestingController;
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    session = TestBed.inject(AuthSession);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('stores tokens per tab without storing the password', async () => {
    const login = session.login('owner', 'private-password');
    const request = http.expectOne(endpoint);
    expect(request.request.body.get('grant_type')).toBe('password');
    request.flush({ access_token: 'access', refresh_token: 'refresh', expires_in: 300 });
    await login;
    expect(await session.accessToken()).toBe('access');
    expect(sessionStorage.getItem('pilot-flow.session')).not.toContain('private-password');
    session.logout();
    expect(session.authenticated()).toBe(false);
    expect(sessionStorage.getItem('pilot-flow.session')).toBeNull();
  });

  it('shares one refresh across parallel catalog requests', async () => {
    const login = session.login('owner', 'password');
    http
      .expectOne(endpoint)
      .flush({ access_token: 'old', refresh_token: 'refresh', expires_in: 0 });
    await login;
    const first = session.accessToken();
    const second = session.accessToken();
    const request = http.expectOne(endpoint);
    expect(request.request.body.get('grant_type')).toBe('refresh_token');
    request.flush({ access_token: 'renewed', refresh_token: 'rotated', expires_in: 300 });
    expect(await Promise.all([first, second])).toEqual(['renewed', 'renewed']);
  });

  it('clears an invalid refresh session and requires login', async () => {
    const login = session.login('owner', 'password');
    http
      .expectOne(endpoint)
      .flush({ access_token: 'old', refresh_token: 'refresh', expires_in: 0 });
    await login;
    const result = expect(session.accessToken()).rejects.toThrow('Не удалось войти');
    http.expectOne(endpoint).flush({}, { status: 400, statusText: 'Invalid grant' });
    await result;
    expect(session.authenticated()).toBe(false);
  });
});
