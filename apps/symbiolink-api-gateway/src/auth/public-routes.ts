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
const TEMPLATES_EXACT = '/api/v1/templates';
const TEMPLATES_CODE_PREFIX = '/api/v1/templates/';
const ENCODED_SLASH = '%2f';

function isPublicTemplatePath(pathname: string): boolean {
  if (pathname === TEMPLATES_EXACT) return true;
  if (!pathname.startsWith(TEMPLATES_CODE_PREFIX)) return false;
  const code = pathname.slice(TEMPLATES_CODE_PREFIX.length);
  return (
    code.length > 0 &&
    !code.includes('/') &&
    !code.includes('\\') &&
    !code.toLowerCase().includes(ENCODED_SLASH)
  );
}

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
    pathname.startsWith(API_GO_LINK_PREFIX) ||
    isPublicTemplatePath(pathname)
  );
}
