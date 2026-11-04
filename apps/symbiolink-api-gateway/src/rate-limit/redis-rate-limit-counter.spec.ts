import {
  RedisRateLimitCounter,
  type RedisCommands,
} from './redis-rate-limit-counter.js';

const WINDOW_SECONDS = 60;
const KEY = 'ratelimit:1.2.3.4';

function buildRedis(count: number, ttl: number) {
  const exec = vi.fn().mockResolvedValue([
    [null, count],
    [null, 1],
    [null, ttl],
  ]);
  const transaction = { incr: vi.fn(), expire: vi.fn(), ttl: vi.fn(), exec };
  transaction.incr.mockReturnValue(transaction);
  transaction.expire.mockReturnValue(transaction);
  transaction.ttl.mockReturnValue(transaction);
  const redis = { multi: vi.fn(() => transaction) } satisfies RedisCommands;
  return { redis, transaction };
}

describe('RedisRateLimitCounter', () => {
  it('counts, sets the TTL only if missing and reads it in one MULTI', async () => {
    const { redis, transaction } = buildRedis(1, WINDOW_SECONDS);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(redis.multi).toHaveBeenCalledTimes(1);
    expect(transaction.incr).toHaveBeenCalledWith(KEY);
    expect(transaction.expire).toHaveBeenCalledWith(KEY, WINDOW_SECONDS, 'NX');
    expect(transaction.ttl).toHaveBeenCalledWith(KEY);
    expect(result).toEqual({ count: 1, retryAfterSeconds: WINDOW_SECONDS });
  });

  it('reports the remaining TTL on later hits', async () => {
    const { redis } = buildRedis(7, 42);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(result).toEqual({ count: 7, retryAfterSeconds: 42 });
  });

  it('never reports a retry delay below one second', async () => {
    const { redis } = buildRedis(9, -1);

    const result = await new RedisRateLimitCounter(redis).hit(
      '1.2.3.4',
      WINDOW_SECONDS,
    );

    expect(result.retryAfterSeconds).toBe(1);
  });

  it('fails when Redis aborts the transaction', async () => {
    const { redis, transaction } = buildRedis(1, 1);
    transaction.exec.mockResolvedValue(null);

    await expect(
      new RedisRateLimitCounter(redis).hit('1.2.3.4', WINDOW_SECONDS),
    ).rejects.toThrow('aborted');
  });

  it('fails when a command inside the transaction fails', async () => {
    const { redis, transaction } = buildRedis(1, 1);
    transaction.exec.mockResolvedValue([[new Error('WRONGTYPE'), undefined]]);

    await expect(
      new RedisRateLimitCounter(redis).hit('1.2.3.4', WINDOW_SECONDS),
    ).rejects.toThrow('WRONGTYPE');
  });
});
