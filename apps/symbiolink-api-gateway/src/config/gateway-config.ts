export const GATEWAY_CONFIG = Symbol('GATEWAY_CONFIG');

const DEFAULT_RATE_LIMIT = 60;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60;
const DEFAULT_VISITS_RATE_LIMIT = 10;
const DEFAULT_REDIS_URL = 'redis://localhost:6379/0';
// ms-media admite 5 MiB por imagen + 64 KiB de encuadre multipart: el borde rechaza lo que el servicio rechazaría.
const DEFAULT_MAX_REQUEST_BODY_BYTES = 5_308_416;

export type ServiceName =
  | 'identity'
  | 'profile'
  | 'plan'
  | 'payment'
  | 'media'
  | 'template'
  | 'analytics';
export type ServiceUrls = Readonly<Record<ServiceName, string>>;

const SERVICE_SETTINGS: ReadonlyArray<readonly [ServiceName, string, string]> =
  [
    ['identity', 'MS_IDENTITY_URL', 'http://localhost:8081'],
    ['profile', 'MS_PROFILE_URL', 'http://localhost:8082'],
    ['plan', 'MS_PLAN_URL', 'http://localhost:8000'],
    ['payment', 'MS_PAYMENT_URL', 'http://localhost:8083'],
    ['media', 'MS_MEDIA_URL', 'http://localhost:8001'],
    ['template', 'MS_TEMPLATE_URL', 'http://localhost:3001'],
    ['analytics', 'MS_ANALYTICS_URL', 'http://localhost:3002'],
  ];

export interface GatewayConfig {
  readonly corsAllowedOrigins: readonly string[];
  readonly services: ServiceUrls;
  readonly rateLimit: number;
  readonly rateLimitWindowSeconds: number;
  readonly visitsRateLimit: number;
  readonly visitsRateLimitWindowSeconds: number;
  readonly maxRequestBodyBytes: number;
  readonly redisUrl: string;
  readonly jwtPublicKeyPath?: string;
}

type Environment = Readonly<Record<string, string | undefined>>;

function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const value = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function stripTrailingSlashes(url: string): string {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
}

function loadServices(env: Environment): ServiceUrls {
  const entries = SERVICE_SETTINGS.map(([name, variable, fallback]) => [
    name,
    stripTrailingSlashes(env[variable] ?? fallback),
  ]);
  return Object.fromEntries(entries) as ServiceUrls;
}

export function loadGatewayConfig(
  env: Environment = process.env,
): GatewayConfig {
  const rateLimitWindowSeconds = parsePositiveInt(
    env.THROTTLE_TTL,
    DEFAULT_RATE_LIMIT_WINDOW_SECONDS,
  );
  return {
    corsAllowedOrigins: parseOrigins(env.CORS_ALLOWED_ORIGINS),
    services: loadServices(env),
    rateLimit: parsePositiveInt(env.THROTTLE_LIMIT, DEFAULT_RATE_LIMIT),
    rateLimitWindowSeconds,
    visitsRateLimit: parsePositiveInt(
      env.THROTTLE_VISITS_LIMIT,
      DEFAULT_VISITS_RATE_LIMIT,
    ),
    visitsRateLimitWindowSeconds: parsePositiveInt(
      env.THROTTLE_VISITS_TTL,
      rateLimitWindowSeconds,
    ),
    maxRequestBodyBytes: parsePositiveInt(
      env.MAX_REQUEST_BODY_BYTES,
      DEFAULT_MAX_REQUEST_BODY_BYTES,
    ),
    redisUrl: env.REDIS_URL ?? DEFAULT_REDIS_URL,
    jwtPublicKeyPath: env.JWT_PUBLIC_KEY_PATH || undefined,
  };
}
