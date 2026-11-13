import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { isHealthCheck } from '../auth/public-routes.js';
import {
  GATEWAY_CONFIG,
  type GatewayConfig,
} from '../config/gateway-config.js';
import {
  RATE_LIMIT_COUNTER,
  type RateLimitCounter,
  type RateLimitHit,
} from './redis-rate-limit-counter.js';

const UNKNOWN_IDENTITY = 'unknown';
const ANONYMOUS_PROFILE = 'anonymous';
const VISITS_PATH = '/api/v1/analytics/visits';
const LIMIT_EXCEEDED_DETAIL = 'Too many requests, retry later';

type RateLimitConfig = Pick<
  GatewayConfig,
  | 'rateLimit'
  | 'rateLimitWindowSeconds'
  | 'visitsRateLimit'
  | 'visitsRateLimitWindowSeconds'
>;

interface RateLimitPolicy {
  readonly identity: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

function normalizePath(originalUrl: string): string {
  const path = originalUrl.split('?')[0] ?? '';
  return path.length > 1 && path.endsWith('/') ? path.slice(0, -1) : path;
}

function extractProfileKey(body: unknown): string {
  if (!body || typeof body !== 'object') return ANONYMOUS_PROFILE;
  const raw = (body as { profileId?: unknown }).profileId;
  return typeof raw === 'string' && raw.trim().length > 0
    ? raw.trim()
    : ANONYMOUS_PROFILE;
}

@Injectable()
export class RedisRateLimiterGuard implements CanActivate {
  constructor(
    @Inject(RATE_LIMIT_COUNTER) private readonly counter: RateLimitCounter,
    @Inject(GATEWAY_CONFIG) private readonly config: RateLimitConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    if (isHealthCheck(request.method, request.originalUrl)) return true;

    const policy = this.resolvePolicy(request);
    const { count, retryAfterSeconds } = await this.countHit(
      policy.identity,
      policy.windowSeconds,
    );
    if (count <= policy.limit) return true;
    http
      .getResponse<Response>()
      .setHeader('Retry-After', String(retryAfterSeconds));
    throw new HttpException(
      LIMIT_EXCEEDED_DETAIL,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private resolvePolicy(request: Request): RateLimitPolicy {
    const clientIp = request.ip ?? UNKNOWN_IDENTITY;
    if (
      request.method === 'POST' &&
      normalizePath(request.originalUrl) === VISITS_PATH
    ) {
      const profileKey = extractProfileKey(request.body);
      return {
        identity: `visits:${clientIp}:${profileKey}`,
        limit: this.config.visitsRateLimit,
        windowSeconds: this.config.visitsRateLimitWindowSeconds,
      };
    }
    return {
      identity: clientIp,
      limit: this.config.rateLimit,
      windowSeconds: this.config.rateLimitWindowSeconds,
    };
  }

  // Fails closed, like the token blacklist: without the counter the limit
  // cannot be enforced, so answer 503 right away instead of hanging.
  private async countHit(
    identity: string,
    windowSeconds: number,
  ): Promise<RateLimitHit> {
    try {
      return await this.counter.hit(identity, windowSeconds);
    } catch (cause) {
      throw new ServiceUnavailableException('Rate limiter unavailable', {
        cause,
      });
    }
  }
}
