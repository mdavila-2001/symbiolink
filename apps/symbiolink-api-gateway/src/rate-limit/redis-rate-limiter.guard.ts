import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  GATEWAY_CONFIG,
  type GatewayConfig,
} from '../config/gateway-config.js';
import {
  RATE_LIMIT_COUNTER,
  type RateLimitCounter,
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
    const identity = http.getRequest<Request>().ip ?? UNKNOWN_IDENTITY;
    const { count, retryAfterSeconds } = await this.counter.hit(
      identity,
      this.config.rateLimitWindowSeconds,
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
}
