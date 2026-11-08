package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import java.time.Duration;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.port.TokenBlacklist;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

/** Writes jwt:blacklist:&lt;jti&gt;, the exact key the api-gateway checks with EXISTS. */
@Component
public class RedisTokenBlacklistAdapter implements TokenBlacklist {

    static final String KEY_PREFIX = "jwt:blacklist:";
    private static final String MARKER = "1";

    private final StringRedisTemplate redis;

    public RedisTokenBlacklistAdapter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public void revoke(String jti, Duration remainingLifetime) {
        try {
            redis.opsForValue().set(KEY_PREFIX + jti, MARKER, remainingLifetime);
        } catch (DataAccessException storeDown) {
            throw new TokenBlacklistUnavailableException();
        }
    }
}
