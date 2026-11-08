export const ACCOUNT_ROLES = ['ROLE_USER', 'ROLE_ADMIN', 'ROLE_MODERATOR'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

/** Respuesta de `POST /auth/login` y `POST /auth/refresh` (ms-identity). */
export interface AuthTokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly tokenType: string;
  readonly expiresIn: number;
}

/** Respuesta de `POST /auth/register` (ms-identity). */
export interface RegisteredAccountDto {
  readonly accountId: string;
  readonly email: string;
  readonly role: AccountRole;
  readonly status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION';
}

/** Claims que el gateway exige al access token RS256. */
export interface JwtClaimsPayload {
  readonly sub: string;
  readonly jti: string;
  readonly role: AccountRole;
  readonly exp: number;
}

export interface AnonymousSession {
  readonly status: 'ANONYMOUS';
}

export interface AuthenticatedSession {
  readonly status: 'AUTHENTICATED' | 'REFRESHING';
  readonly accountId: string;
  readonly email: string;
  readonly role: AccountRole;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAtEpochMs: number;
}

export type AuthSessionState = AnonymousSession | AuthenticatedSession;

export const ANONYMOUS_SESSION: AnonymousSession = { status: 'ANONYMOUS' };

const MILLIS_PER_SECOND = 1000;
const BASE64_BLOCK = 4;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isAccountRole(value: unknown): value is AccountRole {
  return ACCOUNT_ROLES.some((role) => role === value);
}

function isJwtClaims(value: unknown): value is JwtClaimsPayload {
  return (
    isRecord(value) &&
    typeof value['sub'] === 'string' &&
    value['sub'].length > 0 &&
    typeof value['jti'] === 'string' &&
    isAccountRole(value['role']) &&
    typeof value['exp'] === 'number'
  );
}

export function isAuthTokenPair(value: unknown): value is AuthTokenPair {
  return (
    isRecord(value) &&
    typeof value['accessToken'] === 'string' &&
    typeof value['refreshToken'] === 'string' &&
    typeof value['tokenType'] === 'string' &&
    typeof value['expiresIn'] === 'number'
  );
}

function decodeBase64Url(segment: string): unknown {
  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / BASE64_BLOCK) * BASE64_BLOCK, '=');
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
}

/** Lee el payload SIN verificar la firma: la verificación es del gateway; aquí solo se muestra identidad. */
export function parseJwtPayload(token: string): JwtClaimsPayload | undefined {
  const segment = token.split('.')[1];
  if (segment === undefined) {
    return undefined;
  }
  const claims = decodeBase64Url(segment);
  return isJwtClaims(claims) ? claims : undefined;
}

export function expiresAtEpochMs(claims: JwtClaimsPayload): number {
  return claims.exp * MILLIS_PER_SECOND;
}
