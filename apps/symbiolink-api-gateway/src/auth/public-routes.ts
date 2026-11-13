import { hasDotSegments } from '../proxy/path-safety.js';

const HEALTH_ROUTE = 'GET /health';
const EXACT_PUBLIC_ROUTES = new Set([
  HEALTH_ROUTE,
  'POST /api/v1/auth/register',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/refresh',
  'POST /api/v1/analytics/visits',
]);
const PUBLIC_PROFILE_PREFIX = '/api/v1/public/profiles/';
const GO_LINK_PREFIX = '/go/';
const API_GO_LINK_PREFIX = '/api/v1/go/';

// Liveness probes must answer even when Redis is down.
export function isHealthCheck(method: string, url: string): boolean {
  const [pathname] = url.split('?');
  return `${method} ${pathname}` === HEALTH_ROUTE;
}

export function isPublicRoute(method: string, url: string): boolean {
  const [pathname] = url.split('?');
  if (hasDotSegments(pathname)) return false;
  if (EXACT_PUBLIC_ROUTES.has(`${method} ${pathname}`)) return true;
  if (method !== 'GET') return false;
  return (
    pathname.startsWith(PUBLIC_PROFILE_PREFIX) ||
    pathname.startsWith(GO_LINK_PREFIX) ||
    pathname.startsWith(API_GO_LINK_PREFIX)
  );
}
