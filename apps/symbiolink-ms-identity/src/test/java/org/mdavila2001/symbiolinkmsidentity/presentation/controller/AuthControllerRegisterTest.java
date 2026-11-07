package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.ResultActions;

class AuthControllerRegisterTest extends IntegrationTestBase {

    private static final String REGISTER = "/api/v1/auth/register";

    @Autowired
    private JdbcClient jdbc;

    private ResultActions register(String email, String password) throws Exception {
        String body = "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password);
        return mvc.perform(post(REGISTER).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private int count(String table) {
        return jdbc.sql("SELECT count(*) FROM " + table).query(Integer.class).single();
    }

    @Test
    void registersAnAccountWithAnArgon2idHashAndAPendingOutboxEvent() throws Exception {
        register("Dev@SymbioLink.io", "s3cret-pass")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accountId").isNotEmpty())
                .andExpect(jsonPath("$.email").value("dev@symbiolink.io"))
                .andExpect(jsonPath("$.role").value("ROLE_USER"))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        String hash = jdbc.sql("SELECT password_hash FROM identity_core.accounts").query(String.class).single();
        assertThat(hash).startsWith("$argon2id$");
        assertThat(jdbc.sql("""
                SELECT count(*) FROM identity_infra.outbox_messages
                WHERE event_type = 'identity.user.registered' AND aggregate_type = 'Account'
                  AND published_at IS NULL AND attempts = 0
                """).query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void rejectsADuplicateEmailEvenWithDifferentCaseAndSpacesAndQueuesNothingNew() throws Exception {
        register("dev@symbiolink.io", "s3cret-pass").andExpect(status().isCreated());

        register(" DEV@SymbioLink.IO ", "another-pass")
                .andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_EMAIL_ALREADY_EXISTS_409"))
                .andExpect(jsonPath("$.type").value("https://errors.symbiolink.io/v1/email-already-exists"))
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.instance").value(REGISTER))
                .andExpect(jsonPath("$.timestamp").isNotEmpty())
                .andExpect(jsonPath("$.traceId").isNotEmpty());

        assertThat(count("identity_core.accounts")).isEqualTo(1);
        assertThat(count("identity_infra.outbox_messages")).isEqualTo(1);
    }

    @Test
    void rejectsAWeakPasswordWithoutCreatingAnything() throws Exception {
        register("dev@symbiolink.io", "short")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_WEAK_PASSWORD_422"));

        assertThat(count("identity_core.accounts")).isZero();
        assertThat(count("identity_infra.outbox_messages")).isZero();
    }

    @Test
    void rejectsAMalformedEmail() throws Exception {
        register("not-an-email", "s3cret-pass")
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    @Test
    void rejectsMissingFieldsAndUnreadableBodies() throws Exception {
        mvc.perform(post(REGISTER).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"))
                .andExpect(jsonPath("$.detail").value(org.hamcrest.Matchers.containsString("email")));
        mvc.perform(post(REGISTER).contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    @Test
    void healthEndpointsArePublic() throws Exception {
        mvc.perform(get("/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.service").value("ms-identity"));
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void protectedRoutesWithoutTheGatewayIdentityAnswerWithAProblem() throws Exception {
        mvc.perform(post("/api/v1/auth/logout"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"))
                .andExpect(jsonPath("$.traceId").isNotEmpty())
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }
}
