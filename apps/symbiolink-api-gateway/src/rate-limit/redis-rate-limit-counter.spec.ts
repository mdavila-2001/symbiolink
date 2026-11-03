import {
  RedisRateLimitCounter,
  type RedisCommands,
} from './redis-rate-limit-counter.js';

const WINDOW_SECONDS = 60;

function buildRedis(count: number, ttl: number) {
  return {
    incr: vi.fn().mockResolvedValue(count),
    expire: vi.fn().mockResolvedValue(1),
    ttl: vi.fn().mockResolvedValue(ttl),
  } satisfies RedisCommands;
}

describe('RedisRateLimitCounter', () => {
  it('starts the window on the first hit', async () => {
    const redis = buildRedis(1, WINDOW_SECONDS);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(redis.incr).toHaveBeenCalledWith('ratelimit:1.2.3.4');
    expect(redis.expire).toHaveBeenCalledWith(
      'ratelimit:1.2.3.4',
      WINDOW_SECONDS,
    );
    expect(result).toEqual({ count: 1, retryAfterSeconds: WINDOW_SECONDS });
  });

  it('does not extend the window on later hits', async () => {
    const redis = buildRedis(7, 42);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(redis.expire).not.toHaveBeenCalled();
    expect(result).toEqual({ count: 7, retryAfterSeconds: 42 });
  });

  it('never reports a retry delay below one second', async () => {
    const redis = buildRedis(9, -1);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(result.retryAfterSeconds).toBe(1);
  });
});
