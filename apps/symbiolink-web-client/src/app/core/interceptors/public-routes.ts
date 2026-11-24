/** Mismas rutas públicas que el gateway (`auth/public-routes.ts`): ahí no se envía token. */
const PUBLIC_POST_PATHS: readonly string[] = [
  '/auth/register',
  '/auth/login',
  '/auth/refresh',
  '/analytics/visits',
];
const PUBLIC_GET_PREFIX = '/public/profiles/';
const PUBLIC_GET_EXACT: readonly string[] = ['/link-sources'];
const AUTH_ENTRY_POINTS: readonly string[] = ['/auth/register', '/auth/login', '/auth/refresh'];

/** Ruta relativa a la API (`/plans/me`) o `undefined` si la URL no pertenece al gateway. */
export function apiPath(url: string, baseUrl: string): string | undefined {
  if (!url.startsWith(baseUrl)) {
    return undefined;
  }
  const rest = url.slice(baseUrl.length);
  return rest.startsWith('/') ? (rest.split('?')[0] ?? rest) : undefined;
}

export function isPublicApiRequest(method: string, path: string): boolean {
  if (method === 'POST') {
    return PUBLIC_POST_PATHS.includes(path);
  }
  return (
    method === 'GET' &&
    (path.startsWith(PUBLIC_GET_PREFIX) || PUBLIC_GET_EXACT.includes(path))
  );
}

/** Un 401 aquí significa credenciales o token de refresco inválidos, no una sesión caducada. */
export function isAuthEntryPoint(path: string): boolean {
  return AUTH_ENTRY_POINTS.includes(path);
}
