import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type ActivatedRouteSnapshot, type RouterStateSnapshot, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStateService } from '../services/auth-state.service';
import { fakeTokenPair } from '../testing/jwt-fixtures';
import { adminRoleGuard } from './admin-role.guard';

const ROUTE = {} as ActivatedRouteSnapshot;
const ADMIN_STATE = { url: '/admin' } as RouterStateSnapshot;
const FAR_FUTURE = Date.UTC(2099, 0, 1);

function base64Url(value: object): string {
  const utf8 = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)));
  return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fakeAdminTokenPair(expiresAtEpochMs: number) {
  const claims = {
    sub: '550e8400-e29b-41d4-a716-446655440000',
    jti: `jti-admin-${expiresAtEpochMs}`,
    role: 'ROLE_ADMIN',
    iat: Math.floor((expiresAtEpochMs - 900_000) / 1000),
    exp: Math.floor(expiresAtEpochMs / 1000),
  };
  const token = `${base64Url({ alg: 'RS256', typ: 'JWT' })}.${base64Url(claims)}.signature`;
  return {
    accessToken: token,
    refreshToken: 'admin-refresh-token',
    tokenType: 'Bearer',
    expiresIn: 900,
  };
}

function runGuard(state: RouterStateSnapshot): boolean | UrlTree {
  return TestBed.runInInjectionContext(() => adminRoleGuard(ROUTE, state)) as boolean | UrlTree;
}

describe('adminRoleGuard', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('Given an anonymous visitor, When accessing /admin, Then it redirects to /auth with returnUrl', () => {
    const result = runGuard(ADMIN_STATE);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/auth?returnUrl=%2Fadmin');
  });

  it('Given an authenticated standard user (ROLE_USER), When accessing /admin, Then it redirects to /dashboard', () => {
    TestBed.inject(AuthStateService).establishSession(fakeTokenPair(FAR_FUTURE), 'user@symbiolink.io');

    const result = runGuard(ADMIN_STATE);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/dashboard');
  });

  it('Given an authenticated administrator (ROLE_ADMIN), When accessing /admin, Then access is allowed', () => {
    TestBed.inject(AuthStateService).establishSession(fakeAdminTokenPair(FAR_FUTURE), 'admin@symbiolink.io');

    const result = runGuard(ADMIN_STATE);

    expect(result).toBe(true);
  });
});
