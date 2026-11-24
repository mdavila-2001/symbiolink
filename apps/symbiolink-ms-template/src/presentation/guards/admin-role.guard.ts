import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

const ACCOUNT_HEADER = 'x-account-id';
const ROLE_HEADER = 'x-user-role';
const REQUIRED_ADMIN_ROLE = 'ROLE_ADMIN';
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface AdminIdentity {
  readonly accountId: string;
  readonly role: typeof REQUIRED_ADMIN_ROLE;
}

export interface AdminAuthenticatedRequest {
  readonly headers: Record<string, string | readonly string[] | undefined>;
  adminIdentity?: AdminIdentity;
}

@Injectable()
export class AdminRoleGuard implements CanActivate {
  public canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<AdminAuthenticatedRequest>();
    const accountId = this.extractAccountId(request.headers);
    this.assertAdminRole(request.headers);

    request.adminIdentity = {
      accountId,
      role: REQUIRED_ADMIN_ROLE,
    };
    return true;
  }

  private extractAccountId(
    headers: Record<string, string | readonly string[] | undefined>,
  ): string {
    const raw = headers[ACCOUNT_HEADER];
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (!UUID_PATTERN.test(value)) {
      throw new UnauthorizedException(
        'Header X-Account-Id must be a valid UUID.',
      );
    }
    return value;
  }

  private assertAdminRole(
    headers: Record<string, string | readonly string[] | undefined>,
  ): void {
    const raw = headers[ROLE_HEADER];
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (value !== REQUIRED_ADMIN_ROLE) {
      throw new ForbiddenException('Admin role ROLE_ADMIN is required.');
    }
  }
}
