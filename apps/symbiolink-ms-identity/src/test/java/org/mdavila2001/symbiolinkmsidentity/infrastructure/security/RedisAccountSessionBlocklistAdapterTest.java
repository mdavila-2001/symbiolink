package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.TokenLifetimes;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.springframework.data.redis.RedisConnectionFailureException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

class RedisAccountSessionBlocklistAdapterTest {

    private static final Duration ACCESS_TTL = Duration.ofSeconds(900);
    private static final Duration REFRESH_TTL = Duration.ofDays(7);

    private StringRedisTemplate redis;
    private ValueOperations<String, String> valueOps;
    private RedisAccountSessionBlocklistAdapter adapter;
    private AccountId accountId;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        redis = mock(StringRedisTemplate.class);
        valueOps = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(valueOps);
        adapter = new RedisAccountSessionBlocklistAdapter(redis, new TokenLifetimes(ACCESS_TTL, REFRESH_TTL));
        accountId = AccountId.newId();
    }

    @Test
    void writesBlockedKeyWithAccessTokenTtl() {
        adapter.block(accountId);

        verify(valueOps).set("jwt:account:blocked:" + accountId.value(), "1", ACCESS_TTL);
    }

    @Test
    void deletesBlockedKeyOnUnblock() {
        adapter.unblock(accountId);

        verify(redis).delete("jwt:account:blocked:" + accountId.value());
    }

    @Test
    void translatesRedisFailureOnBlockToTokenBlacklistUnavailable() {
        doThrow(new RedisConnectionFailureException("redis down"))
                .when(valueOps)
                .set("jwt:account:blocked:" + accountId.value(), "1", ACCESS_TTL);

        assertThatThrownBy(() -> adapter.block(accountId))
                .isInstanceOf(TokenBlacklistUnavailableException.class);
    }

    @Test
    void translatesRedisFailureOnUnblockToTokenBlacklistUnavailable() {
        when(redis.delete("jwt:account:blocked:" + accountId.value()))
                .thenThrow(new RedisConnectionFailureException("redis down"));

        assertThatThrownBy(() -> adapter.unblock(accountId))
                .isInstanceOf(TokenBlacklistUnavailableException.class);
    }
}
