package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import java.time.Duration;
import org.mdavila2001.symbiolinkmsidentity.application.dto.TokenLifetimes;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountSessionBlocklist;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/**
 * Writes jwt:account:blocked:&lt;accountId&gt; (ADR-017), the per-account key the gateway checks next to the jti.
 * The TTL is the longest life of an access token: past it no token issued before the block can still be alive.
 */
@Component
public class RedisAccountSessionBlocklistAdapter implements AccountSessionBlocklist {

    static final String KEY_PREFIX = "jwt:account:blocked:";
    private static final String MARKER = "1";

    private final StringRedisTemplate redis;
    private final Duration blockLifetime;

    public RedisAccountSessionBlocklistAdapter(StringRedisTemplate redis, TokenLifetimes lifetimes) {
        this.redis = redis;
        this.blockLifetime = lifetimes.access();
    }

    @Override
    public void block(AccountId accountId) {
        try {
            redis.opsForValue().set(keyOf(accountId), MARKER, blockLifetime);
        } catch (DataAccessException storeDown) {
            throw new TokenBlacklistUnavailableException();
        }
    }

    @Override
    public void unblock(AccountId accountId) {
        try {
            redis.delete(keyOf(accountId));
        } catch (DataAccessException storeDown) {
            throw new TokenBlacklistUnavailableException();
        }
    }

    private static String keyOf(AccountId accountId) {
        return KEY_PREFIX + accountId;
    }
}
