import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { apiBaseUrl } from '../environments/environment';
import { appConfig } from './app.config';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/config/api-config.token';
import { authSessionGuard, guestOnlyGuard } from './core/guards/auth-session.guard';
import { AuthStateService } from './core/services/auth-state.service';
import { fakeTokenPair } from './core/testing/jwt-fixtures';

describe('appConfig', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [...appConfig.providers, provideHttpClientTesting()] });
  });

  it('Given the application config, When resolved, Then the API base url comes from the environment', () => {
    expect(TestBed.inject(API_BASE_URL)).toBe(apiBaseUrl);
  });

  it('Given a session, When a private api route is called, Then the registered interceptors add the Bearer token', () => {
    const auth = TestBed.inject(AuthStateService);
    auth.establishSession(fakeTokenPair(Date.UTC(2099, 0, 1)), 'a@b.io');

    const url = `${apiBaseUrl}/plans/me`;

    TestBed.inject(HttpClient).get(url).subscribe();

    const request = TestBed.inject(HttpTestingController).expectOne(url).request;
    expect(request.headers.get('Authorization')).toBe(`Bearer ${auth.accessToken()}`);
  });
});

describe('routes', () => {
  it('Given the route table, When read, Then only /dashboard requires a session and /auth is guests-only', () => {
    const byPath = (path: string) => routes.find((route) => route.path === path);

    expect(byPath('dashboard')?.canActivate).toEqual([authSessionGuard]);
    expect(byPath('auth')?.canActivate).toEqual([guestOnlyGuard]);
    expect(byPath(':username')?.canActivate).toBeUndefined();
  });
});
