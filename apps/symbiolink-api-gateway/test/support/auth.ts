import { randomUUID } from 'node:crypto';
import { SignJWT, generateKeyPair } from 'jose';
import { JoseTokenVerifier } from '../../src/auth/token-verifier.js';

const TOKEN_LIFETIME = '5m';

export async function createTestAuth() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const revoked = new Set<string>();
  return {
    verifier: new JoseTokenVerifier(publicKey),
    blacklist: { isRevoked: async (jti: string) => revoked.has(jti) },
    revoke: (jti: string) => void revoked.add(jti),
    tokenFor: (
      role = 'ROLE_USER',
      accountId = 'acc-1',
      jti: string = randomUUID(),
    ) =>
      new SignJWT({ role })
        .setProtectedHeader({ alg: 'RS256' })
        .setSubject(accountId)
        .setJti(jti)
        .setExpirationTime(TOKEN_LIFETIME)
        .sign(privateKey),
  };
}
