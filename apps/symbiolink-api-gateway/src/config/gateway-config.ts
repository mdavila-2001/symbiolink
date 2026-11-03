export const GATEWAY_CONFIG = Symbol('GATEWAY_CONFIG');

export interface GatewayConfig {
  readonly corsAllowedOrigins: readonly string[];
}

type Environment = Readonly<Record<string, string | undefined>>;

function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export function loadGatewayConfig(env: Environment = process.env): GatewayConfig {
  return { corsAllowedOrigins: parseOrigins(env.CORS_ALLOWED_ORIGINS) };
}
