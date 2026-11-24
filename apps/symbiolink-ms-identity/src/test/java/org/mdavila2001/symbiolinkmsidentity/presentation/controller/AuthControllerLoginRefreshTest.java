package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import java.security.PublicKey;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.security.PemKeyLoader;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.mdavila2001.symbiolinkmsidentity.support.TestInfrastructure;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.json.JsonMapper;

class AuthControllerLoginRefreshTest extends IntegrationTestBase {

    private static final String EMAIL = "login@symbiolink.io";
    private static final String PASSWORD = "s3cret-pass";

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private JsonMapper json;

    private PublicKey publicKey;

    @BeforeEach
    void registerAnAccount() throws Exception {
        publicKey = PemKeyLoader.loadPublicKey(TestInfrastructure.keyDirectory().resolve("public.key"));
        post("/api/v1/auth/register", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(EMAIL, PASSWORD))
                .andExpect(status().isCreated());
    }

    private ResultActions post(String path, String body) throws Exception {
        return mvc.perform(MockMvcRequestBuilders.post(path)
                .contentType(MediaType.APPLICATION_JSON).content(body)
                .header("X-Client-IP", "203.0.113.9").header("User-Agent", "JUnit/Login"));
    }

    private ResultActions login(String password) throws Exception {
        return post("/api/v1/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(EMAIL, password));
    }

    private ResultActions refresh(String token) throws Exception {
        return post("/api/v1/auth/refresh", "{\"refreshToken\":\"%s\"}".formatted(token));
    }

    private String field(ResultActions result, String name) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString()).get(name).asString();
    }

    private int count(String sql) {
        return jdbc.sql(sql).query(Integer.class).single();
    }

    @Test
    void logsInWithTokensTheGatewayAccepts() throws Exception {
        ResultActions result = login(PASSWORD)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.expiresIn").value(900))
                .andExpect(jsonPath("$.refreshToken").isNotEmpty());

        Claims claims = Jwts.parser().verifyWith(publicKey).build()
                .parseSignedClaims(field(result, "accessToken")).getPayload();
        String accountId = jdbc.sql("SELECT id::text FROM identity_core.accounts").query(String.class).single();
        assertThat(claims.getSubject()).isEqualTo(accountId);
        assertThat(claims.getId()).isNotBlank();
        assertThat(claims.get("role", String.class)).isEqualTo("ROLE_USER");
        long lifetime = claims.getExpiration().getTime() - claims.getIssuedAt().getTime();
        assertThat(lifetime).isEqualTo(900_000L);
    }

    @Test
    void persistsOnlyTheSha256OfTheRefreshTokenWithTheClientOrigin() throws Exception {
        String refreshToken = field(login(PASSWORD), "refreshToken");

        var row = jdbc.sql("SELECT token_hash, ip_address, device_fingerprint, "
                        + "expires_at - created_at AS ttl FROM identity_core.refresh_sessions")
                .query().singleRow();
        assertThat(row.get("token_hash").toString()).hasSize(64).doesNotContain(refreshToken);
        assertThat(row.get("ip_address")).isEqualTo("203.0.113.9");
        assertThat(row.get("device_fingerprint")).isEqualTo("JUnit/Login");
        assertThat(row.get("ttl").toString()).contains("7 days");
    }

    @Test
    void unknownEmailAndWrongPasswordAreIndistinguishable() throws Exception {
        String wrongPassword = login("wrong-password").andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();
        String unknownEmail = post("/api/v1/auth/login", "{\"email\":\"ghost@symbiolink.io\",\"password\":\"x\"}")
                .andExpect(status().isUnauthorized()).andReturn().getResponse().getContentAsString();

        assertThat(json.readTree(wrongPassword).get("code").asString()).isEqualTo("ERR_INVALID_CREDENTIALS_401");
        assertThat(json.readTree(wrongPassword).get("detail")).isEqualTo(json.readTree(unknownEmail).get("detail"));
    }

    @Test
    void aSuspendedAccountGets403OnlyWithTheRightPassword() throws Exception {
        jdbc.sql("UPDATE identity_core.accounts SET status = 'SUSPENDED'").update();

        login("wrong-password").andExpect(status().isUnauthorized());
        login(PASSWORD).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ERR_ACCOUNT_SUSPENDED_403"));
    }

    @Test
    void theFifthFailureLocksTheAccountEvenAgainstTheRightPassword() throws Exception {
        for (int i = 0; i < 5; i++) {
            login("wrong-password").andExpect(status().isUnauthorized());
        }

        login(PASSWORD)
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.code").value("ERR_ACCOUNT_LOCKED_423"))
                .andExpect(header().exists("Retry-After"));
        assertThat(count("SELECT count(*) FROM identity_core.accounts WHERE locked_until > now()")).isEqualTo(1);
    }

    @Test
    void failuresAreCountedAndASuccessResetsThem() throws Exception {
        login("wrong-password");
        login("wrong-password");
        assertThat(count("SELECT failed_login_attempts FROM identity_core.accounts")).isEqualTo(2);

        login(PASSWORD).andExpect(status().isOk());

        assertThat(count("SELECT failed_login_attempts FROM identity_core.accounts")).isZero();
    }

    @Test
    void anExpiredLockAllowsLoginAgain() throws Exception {
        for (int i = 0; i < 5; i++) {
            login("wrong-password");
        }
        jdbc.sql("UPDATE identity_core.accounts SET locked_until = now() - interval '1 second'").update();

        login(PASSWORD).andExpect(status().isOk());
    }

    @Test
    void refreshRotatesTheSessionAndTheOldTokenStopsWorking() throws Exception {
        String first = field(login(PASSWORD), "refreshToken");

        ResultActions rotated = refresh(first).andExpect(status().isOk()).andExpect(jsonPath("$.accessToken").isNotEmpty());
        String second = field(rotated, "refreshToken");

        assertThat(second).isNotEqualTo(first);
        assertThat(count("SELECT count(*) FROM identity_core.refresh_sessions")).isEqualTo(2);
        assertThat(count("SELECT count(*) FROM identity_core.refresh_sessions WHERE revoked_at IS NULL")).isEqualTo(1);
        refresh(first).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_REFRESH_TOKEN_401"));
    }

    @Test
    void reusingARotatedTokenRevokesTheWholeChain() throws Exception {
        String first = field(login(PASSWORD), "refreshToken");
        String second = field(refresh(first), "refreshToken");

        refresh(first).andExpect(status().isUnauthorized());

        assertThat(count("SELECT count(*) FROM identity_core.refresh_sessions WHERE revoked_at IS NULL")).isZero();
        refresh(second).andExpect(status().isUnauthorized());
    }

    @Test
    void anExpiredOrUnknownRefreshTokenIsRejected() throws Exception {
        String token = field(login(PASSWORD), "refreshToken");
        jdbc.sql("UPDATE identity_core.refresh_sessions SET expires_at = now() - interval '1 second'").update();

        refresh(token).andExpect(status().isUnauthorized());
        refresh("never-issued").andExpect(status().isUnauthorized());
    }

    @Test
    void aSuspendedAccountCannotRefresh() throws Exception {
        String token = field(login(PASSWORD), "refreshToken");
        jdbc.sql("UPDATE identity_core.accounts SET status = 'SUSPENDED'").update();

        refresh(token).andExpect(status().isForbidden());
    }

    @Test
    void validationErrorsOnLoginAndRefreshAre422() throws Exception {
        post("/api/v1/auth/login", "{}").andExpect(status().isUnprocessableContent());
        post("/api/v1/auth/refresh", "{}").andExpect(status().isUnprocessableContent());
    }
}
