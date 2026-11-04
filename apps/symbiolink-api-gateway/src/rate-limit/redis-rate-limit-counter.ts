const KEY_PREFIX = 'ratelimit:';
const MIN_RETRY_AFTER_SECONDS = 1;
const FIRST_HIT = 1;

export interface RedisCommands {
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
}

export interface RateLimitHit {
  readonly count: number;
  readonly retryAfterSeconds: number;
}

export interface RateLimitCounter {
  hit(identity: string, windowSeconds: number): Promise<RateLimitHit>;
}

export const RATE_LIMIT_COUNTER = Symbol('RATE_LIMIT_COUNTER');

export class RedisRateLimitCounter implements RateLimitCounter {
  constructor(private readonly redis: RedisCommands) {}

  async hit(identity: string, windowSeconds: number): Promise<RateLimitHit> {
    const key = `${KEY_PREFIX}${identity}`;
    const count = await this.redis.incr(key);
    if (count === FIRST_HIT) await this.redis.expire(key, windowSeconds);
    const ttl = await this.redis.ttl(key);
    return { count, retryAfterSeconds: Math.max(ttl, MIN_RETRY_AFTER_SECONDS) };
  }
}
