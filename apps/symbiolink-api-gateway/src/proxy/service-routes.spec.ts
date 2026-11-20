import { resolveService } from './service-routes.js';

describe('resolveService', () => {
  it.each([
    ['/api/v1/auth/login', 'identity'],
    ['/api/v1/admin/users/42/suspend', 'identity'],
    ['/api/v1/profiles', 'profile'],
    ['/api/v1/profiles/7/links/reorder', 'profile'],
    ['/api/v1/link-sources', 'profile'],
    ['/api/v1/admin/link-sources', 'profile'],
    ['/api/v1/public/profiles/mario', 'profile'],
    ['/api/v1/plans/upgrade', 'plan'],
    ['/api/v1/admin/plans/PRO/limits', 'plan'],
    ['/api/v1/payments/checkout-sessions', 'payment'],
    ['/api/v1/payments/123', 'payment'],
    ['/api/v1/payments/123/mock-outcome', 'payment'],
    ['/api/v1/admin/payments/blocked-cards', 'payment'],
    ['/api/v1/admin/payments/error-logs', 'payment'],
    ['/api/v1/admin/payments/blocked-cards/123/unblock', 'payment'],
    ['/api/v1/media/upload', 'media'],
    ['/api/v1/templates', 'template'],
    ['/api/v1/admin/templates/1/publish', 'template'],
    ['/api/v1/analytics/profiles/7/dashboard', 'analytics'],
    ['/go/link-123', 'profile'],
    ['/api/v1/go/link-123', 'profile'],
  ])('routes %s to %s', (path, service) => {
    expect(resolveService(path)).toBe(service);
  });

  it('ignores the query string when matching', () => {
    expect(resolveService('/api/v1/templates?category=dark')).toBe('template');
  });

  it('does not match a prefix that merely starts with the same letters', () => {
    expect(resolveService('/api/v1/authx/login')).toBeUndefined();
  });

  it.each([
    '/',
    '/api/v1',
    '/api/v2/auth/login',
    '//evil.test/api/v1/auth/login',
    '/api/v1/payments/webhooks/mock',
    '/api/v1/payments/webhooks/stripe',
  ])('has no service for %s', (path) => {
    expect(resolveService(path)).toBeUndefined();
  });
});
