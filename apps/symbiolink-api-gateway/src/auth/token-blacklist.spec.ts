import { RedisTokenBlacklist } from './token-blacklist.js';

function buildRedis(exists: number) {
  const existsFn = vi.fn().mockResolvedValue(exists);
  return { existsFn, redis: { exists: existsFn } };
}

describe('RedisTokenBlacklist', () => {
  it('reads the jwt:blacklist:<jti> key', async () => {
    const { existsFn, redis } = buildRedis(1);

    await new RedisTokenBlacklist(redis).isRevoked('abc');

    expect(existsFn).toHaveBeenCalledWith('jwt:blacklist:abc');
  });

  it('reports a revoked token when the key exists', async () => {
    await expect(
      new RedisTokenBlacklist(buildRedis(1).redis).isRevoked('abc'),
    ).resolves.toBe(true);
  });

  it('reports a live token when the key is absent', async () => {
    await expect(
      new RedisTokenBlacklist(buildRedis(0).redis).isRevoked('abc'),
    ).resolves.toBe(false);
  });
});
