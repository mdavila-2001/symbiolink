const KEY_PREFIX = 'ratelimit:';
const MIN_RETRY_AFTER_SECONDS = 1;
const ONLY_IF_NO_TTL = 'NX';
const COUNT_REPLY = 0;
const TTL_REPLY = 2;

type Reply = readonly [Error | null, unknown];

export interface RedisTransaction {
  incr(key: string): RedisTransaction;
  expire(key: string, seconds: number, mode: 'NX'): RedisTransaction;
  ttl(key: string): RedisTransaction;
  exec(): Promise<readonly Reply[] | null>;
}

export interface RedisCommands {
  multi(): RedisTransaction;
}

export interface RateLimitHit {
  readonly count: number;
  readonly retryAfterSeconds: number;
}

export interface RateLimitCounter {
  hit(identity: string, windowSeconds: number): Promise<RateLimitHit>;
}

export const RATE_LIMIT_COUNTER = Symbol('RATE_LIMIT_COUNTER');

function numberAt(replies: readonly Reply[] | null, index: number): number {
  const [error, value] = replies?.[index] ?? [
    new Error('Redis transaction aborted'),
    undefined,
  ];
  if (error) throw error;
  return Number(value);
}

export class RedisRateLimitCounter implements RateLimitCounter {
  constructor(private readonly redis: RedisCommands) {}

  // INCR + EXPIRE NX + TTL run in one MULTI: the key can never be left
  // without a TTL (a crash between two separate calls would block the IP).
  async hit(identity: string, windowSeconds: number): Promise<RateLimitHit> {
    const key = `${KEY_PREFIX}${identity}`;
    const replies = await this.redis
      .multi()
      .incr(key)
      .expire(key, windowSeconds, ONLY_IF_NO_TTL)
      .ttl(key)
      .exec();
    return {
      count: numberAt(replies, COUNT_REPLY),
      retryAfterSeconds: Math.max(
        numberAt(replies, TTL_REPLY),
        MIN_RETRY_AFTER_SECONDS,
      ),
    };
  }
}
