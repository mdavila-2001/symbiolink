const KEY_PREFIX = 'jwt:blacklist:';

export const TOKEN_BLACKLIST = Symbol('TOKEN_BLACKLIST');

export interface TokenBlacklist {
  isRevoked(jti: string): Promise<boolean>;
}

export interface RedisExistence {
  exists(key: string): Promise<number>;
}

export class RedisTokenBlacklist implements TokenBlacklist {
  constructor(private readonly redis: RedisExistence) {}

  async isRevoked(jti: string): Promise<boolean> {
    return (await this.redis.exists(`${KEY_PREFIX}${jti}`)) > 0;
  }
}
