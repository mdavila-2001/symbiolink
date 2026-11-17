import { RedisTokenBlacklist } from './token-blacklist.js';

function buildRedis(exists: number) {
  const existsFn = vi.fn().mockResolvedValue(exists);
  return { existsFn, redis: { exists: existsFn } };
}

describe('RedisTokenBlacklist', () => {
  it('checks both jti and account block keys in a single EXISTS call', async () => {
    const { existsFn, redis } = buildRedis(1);

    await new RedisTokenBlacklist(redis).isRevoked('abc', 'acc-1');

    expect(existsFn).toHaveBeenCalledTimes(1);
    expect(existsFn).toHaveBeenCalledWith(
      'jwt:blacklist:abc',
      'jwt:account:blocked:acc-1',
    );
  });

  it('reads only jwt:blacklist:<jti> when accountId is omitted', async () => {
    const { existsFn, redis } = buildRedis(0);

    await new RedisTokenBlacklist(redis).isRevoked('abc');

    expect(existsFn).toHaveBeenCalledWith('jwt:blacklist:abc');
  });

  it.each([1, 2])(
    'reports revoked when EXISTS returns %i',
    async (count) => {
      await expect(
        new RedisTokenBlacklist(buildRedis(count).redis).isRevoked('abc', 'acc-1'),
      ).resolves.toBe(true);
    },
  );

  it('reports a live token when both keys are absent', async () => {
    await expect(
      new RedisTokenBlacklist(buildRedis(0).redis).isRevoked('abc', 'acc-1'),
    ).resolves.toBe(false);
  });
});
