import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRfc9457ProblemError, Rfc9457ProblemError } from '../models/problem-details.model';
import { AuthStateService } from '../services/auth-state.service';
import { statusOf } from '../testing/http-fixtures';
import { fakeTokenPair } from '../testing/jwt-fixtures';
import { jwtAuthInterceptor } from './jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from './rfc9457-error.interceptor';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);
const PROBLEM = {
  type: 'https://errors.symbiolink.io/v1/profile-limit-reached',
  title: 'Profile Limit Reached',
  status: 403,
  detail: 'Maximum number of profiles (1) reached for current plan tier.',
  instance: '/api/v1/profiles',
  code: 'ERR_PROFILE_QUOTA_403',
  timestamp: '2026-11-07T12:00:00Z',
  traceId: 'trace-1',
};

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const auth = TestBed.inject(AuthStateService);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  return { auth, navigate, http: TestBed.inject(HttpClient), controller: TestBed.inject(HttpTestingController) };
}

async function failureOf(call: Promise<unknown>): Promise<Rfc9457ProblemError> {
  try {
    await call;
  } catch (error) {
    if (isRfc9457ProblemError(error)) {
      return error;
    }
    throw error;
  }
  throw new Error('the request was expected to fail');
}

describe('rfc9457ErrorInterceptor', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    [403, 'ERR_PROFILE_QUOTA_403'],
    [409, 'ERR_ENTITLEMENTS_NOT_READY_409'],
    [422, 'ERR_VALIDATION_422'],
    [423, 'ERR_ACCOUNT_LOCKED_423'],
    [500, 'ERR_INTERNAL_500'],
  ])('Given a %s problem+json, When it fails, Then it rejects with an Error that keeps the problem', async (status, code) => {
    const { http, controller } = setup();

    const call = failureOf(firstValueFrom(http.post('/api/v1/profiles', {})));
    controller.expectOne('/api/v1/profiles').flush({ ...PROBLEM, status, code }, statusOf(status, { 'Retry-After': '5' }));
    const error = await call;

    expect(error).toBeInstanceOf(Error);
    expect(error.problem.code).toBe(code);
    expect(error.problem.status).toBe(status);
    expect(error.retryAfterSeconds).toBe(5);
  });

  it('Given a network failure, When it fails, Then it is ERR_NETWORK_0', async () => {
    const { http, controller } = setup();

    const call = failureOf(firstValueFrom(http.get('/api/v1/plans/me')));
    controller.expectOne('/api/v1/plans/me').error(new ProgressEvent('error'));

    expect((await call).problem.code).toBe('ERR_NETWORK_0');
  });

  it('Given the reduced gateway body, When it fails with 503, Then it gets a synthetic code', async () => {
    const { http, controller } = setup();

    const call = failureOf(firstValueFrom(http.get('/api/v1/plans/me')));
    controller.expectOne('/api/v1/plans/me').flush(
      { type: 'about:blank', title: 'Service Unavailable', status: 503, detail: 'Session store unavailable', instance: '/api/v1/plans/me' },
      statusOf(503),
    );

    expect((await call).problem.code).toBe('ERR_GATEWAY_503');
  });

  it('Given a revoked token, When a private route answers 401, Then it refreshes and retries once with the new token', async () => {
    const { auth, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

    const call = firstValueFrom(http.get('/api/v1/plans/me'));
    controller.expectOne('/api/v1/plans/me').flush({}, statusOf(401));
    controller.expectOne('/api/v1/auth/refresh').flush(fakeTokenPair(NOW + 1_800_000, 'refresh-2'));
    const retry = await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'));

    expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${auth.accessToken()}`);
    retry.flush({ tier: 'BASICO' });
    await expect(call).resolves.toEqual({ tier: 'BASICO' });
  });

  it('Given the retry also answers 401, When it fails, Then the session ends and the user goes to /auth (no loop)', async () => {
    const { auth, navigate, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

    const call = failureOf(firstValueFrom(http.get('/api/v1/plans/me')));
    controller.expectOne('/api/v1/plans/me').flush({}, statusOf(401));
    controller.expectOne('/api/v1/auth/refresh').flush(fakeTokenPair(NOW + 1_800_000, 'refresh-2'));
    const retry = await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'));
    retry.flush({}, statusOf(401));

    expect((await call).problem.status).toBe(401);
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalled();
    controller.expectNone('/api/v1/auth/refresh');
  });

  it('Given a refresh that is rejected, When a private route answers 401, Then the session is cleared and /auth is opened', async () => {
    const { auth, navigate, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

    const call = failureOf(firstValueFrom(http.get('/api/v1/plans/me')));
    controller.expectOne('/api/v1/plans/me').flush({}, statusOf(401));
    controller.expectOne('/api/v1/auth/refresh').flush({ ...PROBLEM, status: 401, code: 'ERR_INVALID_REFRESH_TOKEN_401' }, statusOf(401));

    expect((await call).problem.code).toBe('ERR_INVALID_REFRESH_TOKEN_401');
    expect(auth.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/auth');
  });

  it.each(['/api/v1/auth/login', '/api/v1/auth/register'])(
    'Given bad credentials on %s, When it answers 401, Then there is no refresh and no redirect',
    async (url) => {
      const { auth, navigate, http, controller } = setup();
      auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

      const call = failureOf(firstValueFrom(http.post(url, {})));
      controller.expectOne(url).flush({ ...PROBLEM, status: 401, code: 'ERR_INVALID_CREDENTIALS_401' }, statusOf(401));

      expect((await call).problem.code).toBe('ERR_INVALID_CREDENTIALS_401');
      expect(auth.isAuthenticated()).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
      controller.expectNone('/api/v1/auth/refresh');
    },
  );

  it('Given a 403 quota error, When it fails, Then the session survives (the facade decides the view state)', async () => {
    const { auth, navigate, http, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'a@b.io');

    const call = failureOf(firstValueFrom(http.post('/api/v1/profiles', {})));
    controller.expectOne('/api/v1/profiles').flush(PROBLEM, statusOf(403));
    await call;

    expect(auth.isAuthenticated()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
