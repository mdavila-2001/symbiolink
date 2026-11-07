import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isRfc9457ProblemError } from '../models/problem-details.model';
import { fakeTokenPair, TEST_ACCOUNT_ID } from '../testing/jwt-fixtures';
import { AuthStateService, REFRESH_MARGIN_MS } from './auth-state.service';
import { SESSION_STORAGE_KEY } from './session-storage.service';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);
const CREDENTIALS = { email: 'a@b.io', password: 's3cret-pass-1234' };

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { auth: TestBed.inject(AuthStateService), http: TestBed.inject(HttpTestingController) };
}

async function loggedIn(expiresInMs = 900_000) {
  const ctx = setup();
  const login = ctx.auth.login(CREDENTIALS);
  ctx.http.expectOne('/api/v1/auth/login').flush(fakeTokenPair(NOW + expiresInMs));
  await login;
  return ctx;
}

describe('AuthStateService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('Given anonymous, When created, Then nothing is authenticated', () => {
    const { auth } = setup();

    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.accessToken()).toBeUndefined();
    expect(auth.accountId()).toBeUndefined();
    expect(auth.isTokenExpired()).toBe(true);
  });

  it('Given valid credentials, When logging in, Then the signals expose the claims of the token', async () => {
    const { auth } = await loggedIn();

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.accountId()).toBe(TEST_ACCOUNT_ID);
    expect(auth.userRole()).toBe('ROLE_USER');
    expect(auth.email()).toBe('a@b.io');
    expect(auth.accessToken()).toContain('.');
    expect(auth.refreshToken()).toBe('refresh-1');
    expect(auth.isTokenExpired()).toBe(false);
    expect(auth.needsRefreshSoon()).toBe(false);
  });

  it('Given a session, When logging in, Then it is mirrored in sessionStorage', async () => {
    await loggedIn();

    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toContain(TEST_ACCOUNT_ID);
  });

  it('Given a stored session, When the service is created again (F5), Then the session is restored', async () => {
    await loggedIn();
    TestBed.resetTestingModule();

    const { auth } = setup();

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.accountId()).toBe(TEST_ACCOUNT_ID);
  });

  it('Given an unreadable access token, When logging in, Then it fails with a problem error and stays anonymous', async () => {
    const { auth, http } = setup();
    const login = auth.login(CREDENTIALS);
    http.expectOne('/api/v1/auth/login').flush({ accessToken: 'garbage', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900 });

    await expect(login).rejects.toSatisfy(isRfc9457ProblemError);
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('Given a token close to expiry, When checked, Then a refresh is due', async () => {
    const { auth } = await loggedIn(REFRESH_MARGIN_MS - 1);

    expect(auth.needsRefreshSoon()).toBe(true);
    expect(auth.isTokenExpired()).toBe(false);
    expect(auth.isTokenExpired(NOW + REFRESH_MARGIN_MS)).toBe(true);
  });

  it('Given registration, When it succeeds, Then it returns the account without starting a session', async () => {
    const { auth, http } = setup();
    const registration = auth.register(CREDENTIALS);
    http.expectOne('/api/v1/auth/register').flush({ accountId: 'x', email: 'a@b.io', role: 'ROLE_USER', status: 'ACTIVE' });

    expect((await registration).accountId).toBe('x');
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('Given two concurrent refreshes, When both run, Then only one request is sent and tokens rotate', async () => {
    const { auth, http } = await loggedIn();

    const first = auth.refreshSession();
    const second = auth.refreshSession();
    const request = http.expectOne('/api/v1/auth/refresh');
    expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
    request.flush(fakeTokenPair(NOW + 1_800_000, 'refresh-2'));
    await Promise.all([first, second]);

    expect(auth.refreshToken()).toBe('refresh-2');
    expect(auth.session().status).toBe('AUTHENTICATED');
  });

  it('Given a failing refresh, When it runs, Then the session is cleared and the error surfaces', async () => {
    const { auth, http } = await loggedIn();

    const refresh = auth.refreshSession();
    http.expectOne('/api/v1/auth/refresh').flush({ title: 'x' }, { status: 401, statusText: 'Unauthorized' });

    await expect(refresh).rejects.toBeDefined();
    expect(auth.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('Given no session, When refreshing, Then it fails without any request', async () => {
    const { auth, http } = setup();

    await expect(auth.refreshSession()).rejects.toSatisfy(isRfc9457ProblemError);
    http.expectNone('/api/v1/auth/refresh');
  });

  it('Given a session, When logging out, Then the server is called and everything is cleared', async () => {
    const { auth, http } = await loggedIn();

    const logout = auth.logout();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 204, statusText: 'No Content' });
    await logout;

    expect(auth.isAuthenticated()).toBe(false);
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it('Given the server fails on logout, When logging out, Then the local session is still closed', async () => {
    const { auth, http } = await loggedIn();

    const logout = auth.logout();
    http.expectOne('/api/v1/auth/logout').flush(null, { status: 503, statusText: 'Unavailable' });

    await expect(logout).rejects.toBeDefined();
    expect(auth.isAuthenticated()).toBe(false);
  });
});
