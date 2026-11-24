import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedRequest, Identity } from './identity.js';
import { isPublicRoute } from './public-routes.js';
import { TOKEN_BLACKLIST, type TokenBlacklist } from './token-blacklist.js';
import { TOKEN_VERIFIER, type TokenVerifier } from './token-verifier.js';

const BEARER_PREFIX = 'Bearer ';
const ADMIN_EXACT = '/api/v1/admin';
const ADMIN_PREFIX = '/api/v1/admin/';
const ADMIN_ROLE = 'ROLE_ADMIN';

function bearerTokenOf(request: AuthenticatedRequest): string | undefined {
  const header = request.headers.authorization;
  if (!header?.startsWith(BEARER_PREFIX)) return undefined;
  return header.slice(BEARER_PREFIX.length).trim() || undefined;
}

function isAdminRoute(url: string): boolean {
  const [rawPath] = url.split('?');
  const normalized = rawPath.replace(/\/+/g, '/');
  return normalized === ADMIN_EXACT || normalized.startsWith(ADMIN_PREFIX);
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(TOKEN_VERIFIER) private readonly verifier: TokenVerifier,
    @Inject(TOKEN_BLACKLIST) private readonly blacklist: TokenBlacklist,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (isPublicRoute(request.method, request.originalUrl)) return true;
    const identity = await this.authenticate(bearerTokenOf(request));
    if (isAdminRoute(request.originalUrl) && identity.role !== ADMIN_ROLE) {
      throw new ForbiddenException('Admin role required');
    }
    request.identity = identity;
    return true;
  }

  private async authenticate(token: string | undefined): Promise<Identity> {
    if (!token) throw new UnauthorizedException('Missing bearer token');
    const identity = await this.verify(token);
    if (await this.isRevoked(identity.jti, identity.accountId))
      throw new UnauthorizedException('Token revoked');
    return identity;
  }

  // Without the blacklist a revoked or suspended account token would be accepted: fail closed.
  private async isRevoked(jti: string, accountId: string): Promise<boolean> {
    try {
      return await this.blacklist.isRevoked(jti, accountId);
    } catch (cause) {
      throw new ServiceUnavailableException('Session store unavailable', {
        cause,
      });
    }
  }

  private async verify(token: string): Promise<Identity> {
    try {
      return await this.verifier.verify(token);
    } catch (cause) {
      throw new UnauthorizedException('Invalid token', { cause });
    }
  }
}
