package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.jsonwebtoken.Jwts;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.security.PemKeyLoader;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.mdavila2001.symbiolinkmsidentity.support.TestInfrastructure;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

class AuthControllerLogoutTest extends IntegrationTestBase {

    private static final String LOGOUT = "/api/v1/auth/logout";

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private StringRedisTemplate redis;

    @Autowired
    private JsonMapper json;

    private String accountId;
    private String accessToken;
    private String refreshToken;

    @BeforeEach
    void registerAndLogIn() throws Exception {
        send("/api/v1/auth/register", "{\"email\":\"out@symbiolink.io\",\"password\":\"s3cret-pass\"}");
        var login = send("/api/v1/auth/login", "{\"email\":\"out@symbiolink.io\",\"password\":\"s3cret-pass\"}");
        var body = json.readTree(login.andReturn().getResponse().getContentAsString());
        accessToken = body.get("accessToken").asString();
        refreshToken = body.get("refreshToken").asString();
        accountId = jdbc.sql("SELECT id::text FROM identity_core.accounts").query(String.class).single();
    }

    private ResultActions send(String path, String body) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post(path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions logout(String bearer, String forwardedAccountId) throws Exception {
        var request = MockMvcRequestBuilders.post(LOGOUT).header("Authorization", "Bearer " + bearer);
        if (forwardedAccountId != null) {
            request.header("X-Account-Id", forwardedAccountId).header("X-User-Role", "ROLE_USER");
        }
        return mvc.perform(request);
    }

    private String jtiOf(String token) {
        var publicKey = PemKeyLoader.loadPublicKey(TestInfrastructure.keyDirectory().resolve("public.key"));
        return Jwts.parser().verifyWith(publicKey).build().parseSignedClaims(token).getPayload().getId();
    }

    @Test
    void logoutBlacklistsTheJtiWithAtMostTheTokenLifetimeAsTtl() throws Exception {
        logout(accessToken, accountId).andExpect(status().isNoContent());

        String key = "jwt:blacklist:" + jtiOf(accessToken);
        assertThat(redis.hasKey(key)).isTrue();
        assertThat(redis.getExpire(key)).isPositive().isLessThanOrEqualTo(900);
    }

    @Test
    void logoutRevokesEveryRefreshSessionSoRefreshStopsWorking() throws Exception {
        logout(accessToken, accountId).andExpect(status().isNoContent());

        assertThat(jdbc.sql("SELECT count(*) FROM identity_core.refresh_sessions WHERE revoked_at IS NULL")
                .query(Integer.class).single()).isZero();
        send("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(refreshToken))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void withoutTheGatewayIdentityTheRequestIsUnauthenticated() throws Exception {
        logout(accessToken, null)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));

        assertThat(redis.hasKey("jwt:blacklist:" + jtiOf(accessToken))).isFalse();
    }

    @Test
    void aTokenOfAnotherAccountCannotLogYouOut() throws Exception {
        logout(accessToken, UUID.randomUUID().toString())
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));

        assertThat(redis.hasKey("jwt:blacklist:" + jtiOf(accessToken))).isFalse();
        assertThat(jdbc.sql("SELECT count(*) FROM identity_core.refresh_sessions WHERE revoked_at IS NULL")
                .query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void aMalformedForwardedIdentityIsUnauthenticated() throws Exception {
        logout(accessToken, "not-a-uuid").andExpect(status().isUnauthorized());
    }

    @Test
    void aGarbageTokenIsRejected() throws Exception {
        logout("garbage", accountId)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));
    }

    @Test
    void aTokenSignedWithAnotherKeyIsRejected() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        KeyPair stranger = generator.generateKeyPair();
        String forged = Jwts.builder().subject(accountId).id("forged-jti").claim("role", "ROLE_USER")
                .expiration(java.util.Date.from(java.time.Instant.now().plusSeconds(600)))
                .signWith(stranger.getPrivate(), Jwts.SIG.RS256).compact();

        logout(forged, accountId).andExpect(status().isUnauthorized());

        assertThat(redis.hasKey("jwt:blacklist:forged-jti")).isFalse();
    }

    @Test
    void aMissingAuthorizationHeaderIsRejected() throws Exception {
        mvc.perform(MockMvcRequestBuilders.post(LOGOUT).header("X-Account-Id", accountId))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));
    }

    @Test
    void loggingOutTwiceIsHarmless() throws Exception {
        logout(accessToken, accountId).andExpect(status().isNoContent());
        logout(accessToken, accountId).andExpect(status().isNoContent());
    }
}
