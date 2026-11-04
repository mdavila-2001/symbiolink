export const GATEWAY_CONFIG = Symbol('GATEWAY_CONFIG');

const DEFAULT_RATE_LIMIT = 60;
const DEFAULT_RATE_LIMIT_WINDOW_SECONDS = 60;
const DEFAULT_REDIS_URL = 'redis://localhost:6379/0';

export interface GatewayConfig {
  readonly corsAllowedOrigins: readonly string[];
  readonly rateLimit: number;
  readonly rateLimitWindowSeconds: number;
  readonly redisUrl: string;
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

export function loadGatewayConfig(env: Environment = process.env): GatewayConfig {
  return {
    corsAllowedOrigins: parseOrigins(env.CORS_ALLOWED_ORIGINS),
    rateLimit: parsePositiveInt(env.THROTTLE_LIMIT, DEFAULT_RATE_LIMIT),
    rateLimitWindowSeconds: parsePositiveInt(env.THROTTLE_TTL, DEFAULT_RATE_LIMIT_WINDOW_SECONDS),
    redisUrl: env.REDIS_URL ?? DEFAULT_REDIS_URL,
  };
}
