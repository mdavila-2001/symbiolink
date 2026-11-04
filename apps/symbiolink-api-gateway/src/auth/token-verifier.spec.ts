import { SignJWT, generateKeyPair } from 'jose';
import { JoseTokenVerifier } from './token-verifier.js';

const SUBJECT = 'acc-42';
const JTI = 'jti-1';

async function setup() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const verifier = new JoseTokenVerifier(publicKey);
  const sign = (
    claims: Record<string, unknown>,
    mutate: (jwt: SignJWT) => SignJWT = (jwt) => jwt,
  ) =>
    mutate(
      new SignJWT(claims)
        .setProtectedHeader({ alg: 'RS256' })
        .setExpirationTime('5m'),
    ).sign(privateKey);
  return { verifier, sign };
}

describe('JoseTokenVerifier', () => {
  it('returns the identity of a valid RS256 token', async () => {
    const { verifier, sign } = await setup();
    const token = await sign({ role: 'ROLE_USER' }, (jwt) =>
      jwt.setSubject(SUBJECT).setJti(JTI),
    );

    await expect(verifier.verify(token)).resolves.toEqual({
      accountId: SUBJECT,
      role: 'ROLE_USER',
      jti: JTI,
    });
  });

  it('rejects a token signed with another key', async () => {
    const { verifier } = await setup();
    const { privateKey: stranger } = await generateKeyPair('RS256');
    const forged = await new SignJWT({ role: 'ROLE_ADMIN' })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject(SUBJECT)
      .setJti(JTI)
      .setExpirationTime('5m')
      .sign(stranger);

    await expect(verifier.verify(forged)).rejects.toThrow();
  });

  it('rejects an expired token', async () => {
    const { verifier, sign } = await setup();
    const token = await sign({ role: 'ROLE_USER' }, (jwt) =>
      jwt.setSubject(SUBJECT).setJti(JTI).setExpirationTime('-1m'),
    );

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it('rejects a token without exp, so it could never expire', async () => {
    const { verifier } = await setup();
    const { privateKey } = await generateKeyPair('RS256');
    const forever = await new SignJWT({ role: 'ROLE_USER' })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject(SUBJECT)
      .setJti(JTI)
      .sign(privateKey);

    await expect(verifier.verify(forever)).rejects.toThrow();
  });

  it('rejects a token without jti, so it could never be revoked', async () => {
    const { verifier, sign } = await setup();
    const token = await sign({ role: 'ROLE_USER' }, (jwt) =>
      jwt.setSubject(SUBJECT),
    );

    await expect(verifier.verify(token)).rejects.toThrow();
  });

  it('rejects a token without subject or role', async () => {
    const { verifier, sign } = await setup();

    await expect(
      verifier.verify(
        await sign({ role: 'ROLE_USER' }, (jwt) => jwt.setJti(JTI)),
      ),
    ).rejects.toThrow();
    await expect(
      verifier.verify(
        await sign({}, (jwt) => jwt.setSubject(SUBJECT).setJti(JTI)),
      ),
    ).rejects.toThrow();
  });

  it('rejects an HS256 token (algorithm confusion) and garbage', async () => {
    const { verifier } = await setup();
    const hmac = await new SignJWT({ role: 'ROLE_ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(SUBJECT)
      .setJti(JTI)
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('secret'));

    await expect(verifier.verify(hmac)).rejects.toThrow();
    await expect(verifier.verify('not-a-jwt')).rejects.toThrow();
  });
});
