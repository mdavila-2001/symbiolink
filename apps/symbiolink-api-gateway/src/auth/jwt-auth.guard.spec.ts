import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { TokenBlacklist } from './token-blacklist.js';
import type { TokenVerifier } from './token-verifier.js';

const IDENTITY = { accountId: 'acc-1', role: 'ROLE_USER', jti: 'jti-1' };

function buildContext(method: string, url: string, authorization?: string) {
  const request: Record<string, unknown> = {
    method,
    originalUrl: url,
    headers: { authorization },
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function buildGuard(
  options: {
    verifies?: boolean;
    revoked?: boolean;
    storeDown?: boolean;
    role?: string;
  } = {},
) {
  const identity = { ...IDENTITY, role: options.role ?? IDENTITY.role };
  const verify = vi.fn(async () => {
    if (options.verifies === false) throw new Error('bad token');
    return identity;
  });
  const isRevoked = vi.fn(async () => {
    if (options.storeDown) throw new Error('Redis down');
    return options.revoked ?? false;
  });
  const verifier = { verify } satisfies TokenVerifier;
  const blacklist = { isRevoked } satisfies TokenBlacklist;
  return { guard: new JwtAuthGuard(verifier, blacklist), verify, isRevoked };
}

describe('JwtAuthGuard', () => {
  it('lets public routes through without looking at the token', async () => {
    const { guard, verify } = buildGuard();

    await expect(
      guard.canActivate(buildContext('POST', '/api/v1/auth/login').context),
    ).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  it.each([undefined, '', 'Basic abc', 'Bearer', 'Bearer '])(
    'rejects a private route with header %j',
    async (header) => {
      const { guard } = buildGuard();

      await expect(
        guard.canActivate(
          buildContext('GET', '/api/v1/profiles/7', header).context,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    },
  );

  it('rejects a token that fails verification', async () => {
    const { guard } = buildGuard({ verifies: false });

    await expect(
      guard.canActivate(
        buildContext('GET', '/api/v1/profiles/7', 'Bearer x').context,
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token whose jti or account is blacklisted', async () => {
    const { guard, isRevoked } = buildGuard({ revoked: true });

    await expect(
      guard.canActivate(
        buildContext('GET', '/api/v1/profiles/7', 'Bearer x').context,
      ),
    ).rejects.toThrow('Token revoked');
    expect(isRevoked).toHaveBeenCalledWith('jti-1', 'acc-1');
  });

  it('attaches the verified identity to the request', async () => {
    const { guard } = buildGuard();
    const { context, request } = buildContext(
      'GET',
      '/api/v1/profiles/7',
      'Bearer good',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.identity).toEqual(IDENTITY);
  });

  it('fails closed with 503 when the blacklist is unreachable', async () => {
    const { guard } = buildGuard({ storeDown: true });

    await expect(
      guard.canActivate(
        buildContext('GET', '/api/v1/profiles/7', 'Bearer x').context,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it.each([
    '/api/v1/admin/users',
    '/api/v1/admin/plans/PRO/limits',
    '//api/v1/admin/templates',
  ])(
    'rejects admin route %s with 403 when role is ROLE_USER',
    async (path) => {
      const { guard } = buildGuard({ role: 'ROLE_USER' });

      await expect(
        guard.canActivate(buildContext('GET', path, 'Bearer good').context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('allows admin routes when role is ROLE_ADMIN', async () => {
    const { guard } = buildGuard({ role: 'ROLE_ADMIN' });
    const { context, request } = buildContext(
      'PATCH',
      '/api/v1/admin/users/acc-2/suspend',
      'Bearer admin',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.identity).toEqual({ ...IDENTITY, role: 'ROLE_ADMIN' });
  });
});
