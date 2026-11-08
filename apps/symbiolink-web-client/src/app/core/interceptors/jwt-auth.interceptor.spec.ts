import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStateService } from '../services/auth-state.service';
import { statusOf } from '../testing/http-fixtures';
import { fakeTokenPair } from '../testing/jwt-fixtures';
import { jwtAuthInterceptor } from './jwt-auth.interceptor';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const auth = TestBed.inject(AuthStateService);
  return { auth, http: TestBed.inject(HttpClient), controller: TestBed.inject(HttpTestingController) };
}

describe('jwtAuthInterceptor', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it.each(['/api/v1/plans/me', '/api/v1/profiles'])(
    'Given a session, When calling the private route %s, Then the Bearer header is added',
    (url) => {
      const { auth, http, controller } = setup();
      auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');
      const token = auth.accessToken();

      http.get(url).subscribe();

      expect(controller.expectOne(url).request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    },
  );

  it.each([
    ['POST', '/api/v1/auth/login'],
    ['POST', '/api/v1/auth/register'],
    ['POST', '/api/v1/auth/refresh'],
    ['GET', '/api/v1/public/profiles/valeria.arch'],
    ['GET', 'https://cdn.example/api/v1/plans/me'],
    ['GET', '/assets/data.json'],
  ])('Given a session, When calling %s %s, Then no Authorization header is sent', (method, url) => {
    const { auth, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

    http.request(method, url, { body: null }).subscribe();

    expect(controller.expectOne(url).request.headers.has('Authorization')).toBe(false);
  });

  it('Given no session, When calling a private route, Then it goes out without a header', () => {
    const { http, controller } = setup();

    http.get('/api/v1/plans/me').subscribe();

    expect(controller.expectOne('/api/v1/plans/me').request.headers.has('Authorization')).toBe(false);
  });

  it('Given a token about to expire, When calling a private route, Then it refreshes first and sends the new token', async () => {
    const { auth, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 10_000), 'a@b.io');

    const response = firstValueFrom(http.get('/api/v1/plans/me'));
    controller.expectOne('/api/v1/auth/refresh').flush(fakeTokenPair(NOW + 1_800_000, 'refresh-2'));
    const call = await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'));

    expect(auth.refreshToken()).toBe('refresh-2');
    expect(call.request.headers.get('Authorization')).toBe(`Bearer ${auth.accessToken()}`);
    call.flush({ ok: true });
    await expect(response).resolves.toEqual({ ok: true });
  });

  it('Given a failing proactive refresh, When calling a private route, Then the session ends and the user goes to /auth', async () => {
    const { auth, http, controller } = setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    auth.establishSession(fakeTokenPair(NOW + 10_000), 'a@b.io');

    const response = firstValueFrom(http.get('/api/v1/plans/me'));
    controller.expectOne('/api/v1/auth/refresh').flush({}, statusOf(401));

    await expect(response).rejects.toBeDefined();
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/auth');
    controller.expectNone('/api/v1/plans/me');
  });
});
