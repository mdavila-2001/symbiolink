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
const LIMIT_EXCEEDED_DETAIL = 'Too many requests, retry later';

type RateLimitConfig = Pick<
  GatewayConfig,
  'rateLimit' | 'rateLimitWindowSeconds'
>;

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
    const { count, retryAfterSeconds } = await this.countHit(
      request.ip ?? UNKNOWN_IDENTITY,
    );
    if (count <= this.config.rateLimit) return true;
    http
      .getResponse<Response>()
      .setHeader('Retry-After', String(retryAfterSeconds));
    throw new HttpException(
      LIMIT_EXCEEDED_DETAIL,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  // Fails closed, like the token blacklist: without the counter the limit
  // cannot be enforced, so answer 503 right away instead of hanging.
  private async countHit(identity: string): Promise<RateLimitHit> {
    try {
      return await this.counter.hit(
        identity,
        this.config.rateLimitWindowSeconds,
      );
    } catch (cause) {
      throw new ServiceUnavailableException('Rate limiter unavailable', {
        cause,
      });
    }
  }
}
