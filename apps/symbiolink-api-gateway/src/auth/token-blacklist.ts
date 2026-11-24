const JTI_KEY_PREFIX = 'jwt:blacklist:';
const ACCOUNT_KEY_PREFIX = 'jwt:account:blocked:';

export const TOKEN_BLACKLIST = Symbol('TOKEN_BLACKLIST');

export interface TokenBlacklist {
  isRevoked(jti: string, accountId?: string): Promise<boolean>;
}

export interface RedisExistence {
  exists(...keys: string[]): Promise<number>;
}

export class RedisTokenBlacklist implements TokenBlacklist {
  constructor(private readonly redis: RedisExistence) {}

  async isRevoked(jti: string, accountId?: string): Promise<boolean> {
    const keys = accountId
      ? [`${JTI_KEY_PREFIX}${jti}`, `${ACCOUNT_KEY_PREFIX}${accountId}`]
      : [`${JTI_KEY_PREFIX}${jti}`];
    return (await this.redis.exists(...keys)) > 0;
  }
}
