/** Variable de entorno con la URL base del API Gateway (sin `/api/v1`). */
export const API_GATEWAY_URL_ENV = 'API_GATEWAY_URL';
export const DEFAULT_API_GATEWAY_URL = 'http://localhost:3000';
/** Origen local de almacenamiento S3/MinIO (solo en Docker Compose local; ausente en producción). */
export const LOCAL_MEDIA_ORIGIN_ENV = 'LOCAL_MEDIA_ORIGIN';
export const LOCAL_MEDIA_MOUNT_PATH = '/media-local';
/** Bucket privado de ms-media: el único prefijo que `/media-local` reenvía a MinIO. */
export const DEFAULT_LOCAL_MEDIA_BUCKET = 'symbiolink-media';
/** El navegador llama a `/api/v1/...` en su propio origen; el servidor SSR lo reenvía al gateway. */
export const API_PROXY_MOUNT_PATH = '/api';
/** Enlaces cortos `/go/:linkId` de la página pública: el gateway responde el 302 al destino. */
export const REDIRECT_PROXY_ROUTE = '/go/:linkId';
export const UPSTREAM_TIMEOUT_MS = 30_000;

export type EnvironmentVariables = Readonly<Record<string, string | undefined>>;

function trimTrailingSlashes(value: string): string {
  let trimmed = value;
  while (trimmed.endsWith('/')) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed;
}

export function readGatewayUrl(env: EnvironmentVariables): string {
  const raw = trimTrailingSlashes((env[API_GATEWAY_URL_ENV] ?? '').trim());
  return raw.length > 0 ? raw : DEFAULT_API_GATEWAY_URL;
}

export function readLocalMediaOrigin(env: EnvironmentVariables): string | undefined {
  const raw = trimTrailingSlashes((env[LOCAL_MEDIA_ORIGIN_ENV] ?? '').trim());
  return raw.length > 0 ? raw : undefined;
}
