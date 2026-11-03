import { hasDotSegments } from '../proxy/path-safety.js';

const EXACT_PUBLIC_ROUTES = new Set([
  'POST /api/v1/auth/register',
  'POST /api/v1/auth/login',
  'POST /api/v1/auth/refresh',
  'POST /api/v1/analytics/visits',
]);
const PUBLIC_PROFILE_PREFIX = '/api/v1/public/profiles/';

export function isPublicRoute(method: string, url: string): boolean {
  const [pathname] = url.split('?');
  if (hasDotSegments(pathname)) return false;
  if (EXACT_PUBLIC_ROUTES.has(`${method} ${pathname}`)) return true;
  return method === 'GET' && pathname.startsWith(PUBLIC_PROFILE_PREFIX);
}
