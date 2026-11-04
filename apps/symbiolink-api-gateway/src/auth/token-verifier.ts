import { readFile } from 'node:fs/promises';
import { importSPKI, jwtVerify, type JWTPayload } from 'jose';
import type { Identity } from './identity.js';

export const TOKEN_VERIFIER = Symbol('TOKEN_VERIFIER');

type VerificationKey = Awaited<ReturnType<typeof importSPKI>>;

export interface TokenVerifier {
  verify(token: string): Promise<Identity>;
}

function toIdentity({ sub, jti, role }: JWTPayload): Identity {
  if (!sub || !jti || typeof role !== 'string' || role.length === 0) {
    throw new Error('Token is missing required claims');
  }
  return { accountId: sub, role, jti };
}

export class JoseTokenVerifier implements TokenVerifier {
  constructor(private readonly publicKey: VerificationKey) {}

  async verify(token: string): Promise<Identity> {
    const { payload } = await jwtVerify(token, this.publicKey, {
      algorithms: ['RS256'],
      requiredClaims: ['exp'],
    });
    return toIdentity(payload);
  }
}

export async function loadTokenVerifier(
  publicKeyPath: string | undefined,
): Promise<TokenVerifier> {
  if (!publicKeyPath)
    throw new Error('JWT_PUBLIC_KEY_PATH is required to verify tokens');
  const pem = await readFile(publicKeyPath, 'utf8');
  return new JoseTokenVerifier(await importSPKI(pem, 'RS256'));
}
