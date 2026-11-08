import { describe, expect, it } from 'vitest';
import { expiresAtEpochMs, isAuthTokenPair, parseJwtPayload } from './auth-session.model';

function base64Url(value: object): string {
  const utf8 = String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value)));
  return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function jwtWith(payload: object): string {
  return `${base64Url({ alg: 'RS256', typ: 'JWT' })}.${base64Url(payload)}.signature`;
}

const CLAIMS = { sub: '7f1c0c2e-0000-4000-8000-000000000001', jti: 'jti-1', role: 'ROLE_USER', exp: 1_800_000_900 };

describe('parseJwtPayload', () => {
  it('Given a gateway-compatible token, When parsed, Then the four claims are returned', () => {
    expect(parseJwtPayload(jwtWith({ ...CLAIMS, iat: 1_800_000_000 }))).toEqual({ ...CLAIMS, iat: 1_800_000_000 });
  });

  it('Given a payload whose base64url needs padding and url-safe chars, When parsed, Then it decodes', () => {
    const claims = { ...CLAIMS, sub: '??>>~~ñ' };

    expect(parseJwtPayload(jwtWith(claims))?.sub).toBe('??>>~~ñ');
  });

  it.each([
    ['garbage', 'not-a-jwt'],
    ['an empty payload', 'a..c'],
    ['a payload that is not JSON', `a.${btoa('{nope')}.c`],
    ['no exp', jwtWith({ sub: 'x', jti: 'j', role: 'ROLE_USER' })],
    ['an unknown role', jwtWith({ ...CLAIMS, role: 'ROLE_ROOT' })],
    ['a blank subject', jwtWith({ ...CLAIMS, sub: '' })],
  ])('Given %s, When parsed, Then it is rejected', (_label, token) => {
    expect(parseJwtPayload(token)).toBeUndefined();
  });

  it('Given claims, When converted, Then exp is expressed in epoch milliseconds', () => {
    const claims = parseJwtPayload(jwtWith(CLAIMS));

    expect(claims && expiresAtEpochMs(claims)).toBe(1_800_000_900_000);
  });
});

describe('isAuthTokenPair', () => {
  it('Given the ms-identity response, When checked, Then it is accepted', () => {
    expect(isAuthTokenPair({ accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: 900 })).toBe(true);
  });

  it.each([null, 'x', {}, { accessToken: 'a' }, { accessToken: 'a', refreshToken: 'r', tokenType: 'Bearer', expiresIn: '900' }])(
    'Given %j, When checked, Then it is rejected',
    (value) => {
      expect(isAuthTokenPair(value)).toBe(false);
    },
  );
});
