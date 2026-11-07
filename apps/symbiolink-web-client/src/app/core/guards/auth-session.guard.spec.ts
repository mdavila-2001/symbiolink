import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type ActivatedRouteSnapshot, type RouterStateSnapshot, UrlTree } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthStateService } from '../services/auth-state.service';
import { fakeTokenPair } from '../testing/jwt-fixtures';
import { authSessionGuard, guestOnlyGuard } from './auth-session.guard';

const ROUTE = {} as ActivatedRouteSnapshot;
const DASHBOARD = { url: '/dashboard' } as RouterStateSnapshot;
const FAR_FUTURE = Date.UTC(2099, 0, 1);

function run(guard: typeof authSessionGuard, state: RouterStateSnapshot): boolean | UrlTree {
  return TestBed.runInInjectionContext(() => guard(ROUTE, state)) as boolean | UrlTree;
}

describe('route guards', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('Given an anonymous visitor, When opening /dashboard, Then authSessionGuard redirects to /auth with the returnUrl', () => {
    const result = run(authSessionGuard, DASHBOARD);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/auth?returnUrl=%2Fdashboard');
  });

  it('Given an authenticated user, When opening /dashboard, Then authSessionGuard lets them in', () => {
    TestBed.inject(AuthStateService).establishSession(fakeTokenPair(FAR_FUTURE), 'a@b.io');

    expect(run(authSessionGuard, DASHBOARD)).toBe(true);
  });

  it('Given an anonymous visitor, When opening /auth, Then guestOnlyGuard lets them in', () => {
    expect(run(guestOnlyGuard, { url: '/auth' } as RouterStateSnapshot)).toBe(true);
  });

  it('Given an authenticated user, When opening /auth, Then guestOnlyGuard sends them to /dashboard', () => {
    TestBed.inject(AuthStateService).establishSession(fakeTokenPair(FAR_FUTURE), 'a@b.io');

    const result = run(guestOnlyGuard, { url: '/auth' } as RouterStateSnapshot);

    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/dashboard');
  });
});
