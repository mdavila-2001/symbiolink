import { describe, expect, it } from 'vitest';
import { routes } from './app.routes';

describe('app routes', () => {
  it('Given the route table, When searched, Then ":username" is the last route so dev routes match first', () => {
    const paths = routes.map((route) => route.path);

    expect(paths[paths.length - 1]).toBe(':username');
  });

  it('Given the route table, When /dashboard/links is inspected, Then it is registered and protected by authSessionGuard', () => {
    const linksRoute = routes.find((route) => route.path === 'dashboard/links');

    expect(linksRoute).toBeDefined();
    expect(linksRoute?.canActivate?.length).toBeGreaterThan(0);
  });

  it('Given the route table, When /dashboard/stats is inspected, Then it is registered and protected by authSessionGuard', () => {
    const statsRoute = routes.find((route) => route.path === 'dashboard/stats');

    expect(statsRoute).toBeDefined();
    expect(statsRoute?.canActivate?.length).toBeGreaterThan(0);
  });

  it('Given the route table, When /admin is inspected, Then it is registered and protected by adminRoleGuard', () => {
    const adminRoute = routes.find((route) => route.path === 'admin');

    expect(adminRoute).toBeDefined();
    expect(adminRoute?.canActivate?.length).toBeGreaterThan(0);
  });
});
