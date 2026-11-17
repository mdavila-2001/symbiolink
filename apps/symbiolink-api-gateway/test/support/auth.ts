import { randomUUID } from 'node:crypto';
import { SignJWT, generateKeyPair } from 'jose';
import { JoseTokenVerifier } from '../../src/auth/token-verifier.js';

const TOKEN_LIFETIME = '5m';

export async function createTestAuth() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const revoked = new Set<string>();
  const blockedAccounts = new Set<string>();
  return {
    verifier: new JoseTokenVerifier(publicKey),
    blacklist: {
      isRevoked: async (jti: string, accountId?: string) =>
        revoked.has(jti) ||
        (accountId !== undefined && blockedAccounts.has(accountId)),
    },
    revoke: (jti: string) => void revoked.add(jti),
    blockAccount: (accountId: string) => void blockedAccounts.add(accountId),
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
