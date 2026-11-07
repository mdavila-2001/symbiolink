import {
  ExecutionContext,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { RedisRateLimiterGuard } from './redis-rate-limiter.guard.js';
import type { RateLimitCounter } from './redis-rate-limit-counter.js';

const LIMIT = 60;
const CLIENT_IP = '203.0.113.9';

function buildContext(ip: string | undefined, url = '/api/v1/profiles/7') {
  const response = { setHeader: vi.fn() };
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ ip, method: 'GET', originalUrl: url }),
      getResponse: () => response,
    }),
  } as unknown as ExecutionContext;
  return { context, response };
}

function buildCounter(count: number, retryAfterSeconds = 30) {
  const hit = vi.fn().mockResolvedValue({ count, retryAfterSeconds });
  return { hit, counter: { hit } satisfies RateLimitCounter };
}

describe('RedisRateLimiterGuard', () => {
  const config = { rateLimit: LIMIT, rateLimitWindowSeconds: 60 };

  it('allows the request number 60 of the window', async () => {
    const { context } = buildContext(CLIENT_IP);

    await expect(
      new RedisRateLimiterGuard(
        buildCounter(LIMIT).counter,
        config,
      ).canActivate(context),
    ).resolves.toBe(true);
  });

  it('blocks request 61 with 429 and Retry-After', async () => {
    const { context, response } = buildContext(CLIENT_IP);
    const guard = new RedisRateLimiterGuard(
      buildCounter(LIMIT + 1, 17).counter,
      config,
    );

    const attempt = guard.canActivate(context);

    await expect(attempt).rejects.toBeInstanceOf(HttpException);
    await expect(attempt).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
    expect(response.setHeader).toHaveBeenCalledWith('Retry-After', '17');
  });

  it('counts per client IP', async () => {
    const { hit, counter } = buildCounter(1);
    const { context } = buildContext(CLIENT_IP);

    await new RedisRateLimiterGuard(counter, config).canActivate(context);

    expect(hit).toHaveBeenCalledWith(CLIENT_IP, 60);
  });

  it('groups requests without a resolvable IP under one bucket', async () => {
    const { hit, counter } = buildCounter(1);
    const { context } = buildContext(undefined);

    await new RedisRateLimiterGuard(counter, config).canActivate(context);

    expect(hit).toHaveBeenCalledWith('unknown', 60);
  });

  it('fails closed with 503 when Redis is unavailable', async () => {
    const { context } = buildContext(CLIENT_IP);
    const counter = { hit: vi.fn().mockRejectedValue(new Error('Redis down')) };

    await expect(
      new RedisRateLimiterGuard(counter, config).canActivate(context),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('does not count or block the health check, even when Redis is down', async () => {
    const { context } = buildContext(CLIENT_IP, '/health');
    const counter = { hit: vi.fn().mockRejectedValue(new Error('Redis down')) };

    await expect(
      new RedisRateLimiterGuard(counter, config).canActivate(context),
    ).resolves.toBe(true);
    expect(counter.hit).not.toHaveBeenCalled();
  });
});
