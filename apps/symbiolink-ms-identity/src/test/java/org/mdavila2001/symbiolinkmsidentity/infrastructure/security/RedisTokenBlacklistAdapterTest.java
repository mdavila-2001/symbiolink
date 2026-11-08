package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

class RedisTokenBlacklistAdapterTest extends IntegrationTestBase {

    @Autowired
    private RedisTokenBlacklistAdapter blacklist;

    @Autowired
    private StringRedisTemplate redis;

    @Test
    void writesTheKeyTheGatewayChecksWithTheRemainingLifetimeAsTtl() {
        blacklist.revoke("jti-123", Duration.ofSeconds(600));

        assertThat(redis.hasKey("jwt:blacklist:jti-123")).isTrue();
        Long ttl = redis.getExpire("jwt:blacklist:jti-123");
        assertThat(ttl).isPositive().isLessThanOrEqualTo(600);
    }

    @Test
    @SuppressWarnings("unchecked")
    void failsClosedWhenRedisIsDown() {
        StringRedisTemplate broken = mock(StringRedisTemplate.class);
        ValueOperations<String, String> ops = mock(ValueOperations.class);
        when(broken.opsForValue()).thenReturn(ops);
        org.mockito.Mockito.doThrow(new RedisConnectionFailureException("down"))
                .when(ops).set("jwt:blacklist:x", "1", Duration.ofSeconds(5));

        assertThatThrownBy(() -> new RedisTokenBlacklistAdapter(broken).revoke("x", Duration.ofSeconds(5)))
                .isInstanceOf(TokenBlacklistUnavailableException.class);
    }
}
