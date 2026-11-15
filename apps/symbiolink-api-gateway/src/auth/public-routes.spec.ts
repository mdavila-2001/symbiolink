import { isPublicRoute } from './public-routes.js';

describe('isPublicRoute', () => {
  it.each([
    ['POST', '/api/v1/auth/register'],
    ['POST', '/api/v1/auth/login'],
    ['POST', '/api/v1/auth/refresh'],
    ['GET', '/api/v1/public/profiles/mario'],
    ['POST', '/api/v1/analytics/visits'],
    ['POST', '/api/v1/auth/login?next=%2Fdashboard'],
    ['GET', '/go/link-123'],
    ['GET', '/go/link-123?utm_source=twitter'],
    ['GET', '/api/v1/go/link-123'],
  ])('%s %s needs no token', (method, path) => {
    expect(isPublicRoute(method, path)).toBe(true);
  });

  it.each([
    ['POST', '/api/v1/auth/logout'],
    ['GET', '/api/v1/auth/login'],
    ['GET', '/api/v1/profiles/7'],
    ['GET', '/api/v1/templates'],
    ['POST', '/api/v1/payments/checkout-sessions'],
    ['POST', '/api/v1/payments/webhooks/mock'],
    ['POST', '/api/v1/payments/webhooks/stripe'],
    ['DELETE', '/api/v1/public/profiles/mario'],
    ['POST', '/api/v1/auth/register/extra'],
    ['POST', '/api/v1/auth/loginx'],
    ['GET', '/'],
    ['GET', '/api/v1/public/profiles/../../profiles/7'],
    ['GET', '/api/v1/public/profiles/%2e%2e/%2e%2e/profiles/7'],
  ])('%s %s requires a token', (method, path) => {
    expect(isPublicRoute(method, path)).toBe(false);
  });
});
