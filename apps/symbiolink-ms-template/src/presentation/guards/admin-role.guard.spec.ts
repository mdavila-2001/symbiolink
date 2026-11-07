import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AdminRoleGuard, type AdminAuthenticatedRequest } from './admin-role.guard.js';

const VALID_ADMIN_UUID = '550e8400-e29b-41d4-a716-446655440000';

function buildContext(headers: Record<string, string | undefined>): {
  context: ExecutionContext;
  request: AdminAuthenticatedRequest;
} {
  const request: AdminAuthenticatedRequest = { headers };
  const context = {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
  return { context, request };
}

describe('AdminRoleGuard', () => {
  const guard = new AdminRoleGuard();

  it('allows access when X-Account-Id is a valid UUID and X-User-Role is ROLE_ADMIN', () => {
    const { context, request } = buildContext({
      'x-account-id': VALID_ADMIN_UUID,
      'x-user-role': 'ROLE_ADMIN',
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.adminIdentity).toEqual({
      accountId: VALID_ADMIN_UUID,
      role: 'ROLE_ADMIN',
    });
  });

  it('throws UnauthorizedException when X-Account-Id is missing or not a valid UUID', () => {
    const missing = buildContext({ 'x-user-role': 'ROLE_ADMIN' });
    expect(() => guard.canActivate(missing.context)).toThrow(
      UnauthorizedException,
    );

    const malformed = buildContext({
      'x-account-id': 'not-a-uuid',
      'x-user-role': 'ROLE_ADMIN',
    });
    expect(() => guard.canActivate(malformed.context)).toThrow(
      UnauthorizedException,
    );
  });

  it('throws ForbiddenException when X-User-Role is not ROLE_ADMIN', () => {
    const regularUser = buildContext({
      'x-account-id': VALID_ADMIN_UUID,
      'x-user-role': 'ROLE_USER',
    });
    expect(() => guard.canActivate(regularUser.context)).toThrow(
      ForbiddenException,
    );

    const missingRole = buildContext({
      'x-account-id': VALID_ADMIN_UUID,
    });
    expect(() => guard.canActivate(missingRole.context)).toThrow(
      ForbiddenException,
    );
  });
});
