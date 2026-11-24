/** Fabrica access tokens de prueba con la forma que emite ms-identity (la firma no se verifica en el cliente). */
const SECONDS_PER_MILLI = 1 / 1000;

function base64Url(value: object): string {
  const utf8 = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)));
  let encoded = btoa(utf8).replaceAll('+', '-').replaceAll('/', '_');
  while (encoded.endsWith('=')) {
    encoded = encoded.slice(0, -1);
  }
  return encoded;
}

export const TEST_ACCOUNT_ID = '7f1c0c2e-0000-4000-8000-000000000001';

export function fakeAccessToken(expiresAtEpochMs: number, accountId: string = TEST_ACCOUNT_ID): string {
  const claims = {
    sub: accountId,
    jti: `jti-${expiresAtEpochMs}`,
    role: 'ROLE_USER',
    iat: Math.floor((expiresAtEpochMs - 900_000) * SECONDS_PER_MILLI),
    exp: Math.floor(expiresAtEpochMs * SECONDS_PER_MILLI),
  };
  return `${base64Url({ alg: 'RS256', typ: 'JWT' })}.${base64Url(claims)}.signature`;
}

export function fakeTokenPair(expiresAtEpochMs: number, refreshToken = 'refresh-1') {
  return {
    accessToken: fakeAccessToken(expiresAtEpochMs),
    refreshToken,
    tokenType: 'Bearer',
    expiresIn: 900,
  };
}
