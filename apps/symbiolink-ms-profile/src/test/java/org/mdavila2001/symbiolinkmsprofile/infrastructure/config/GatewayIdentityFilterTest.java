package org.mdavila2001.symbiolinkmsprofile.infrastructure.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.WebApplicationContext;

@Import(GatewayIdentityFilterTest.ProbeControllerConfig.class)
class GatewayIdentityFilterTest extends IntegrationTestBase {

    private static final String PROBE_PATH = "/api/v1/profiles/_auth-probe";
    private static final String PROBE_VALIDATE_PATH = "/api/v1/profiles/_validate-probe";
    private static final String PROBE_BOOM_PATH = "/api/v1/profiles/_boom-probe";
    private static final String HEALTH_PATH = "/actuator/health";
    private static final String ACCOUNT_ID_HEADER = "X-Account-Id";
    private static final String USER_ROLE_HEADER = "X-User-Role";

    @Autowired
    private WebApplicationContext context;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .build();
    }

    @Test
    void rejectsRequestWithoutAccountIdHeaderWithProblemDetails401() throws Exception {
        mockMvc.perform(get(PROBE_PATH))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"))
                .andExpect(jsonPath("$.instance").value(PROBE_PATH));
    }

    @Test
    void rejectsRequestWithNonUuidAccountIdHeaderWithProblemDetails401() throws Exception {
        mockMvc.perform(get(PROBE_PATH).header(ACCOUNT_ID_HEADER, "abc"))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));
    }

    @Test
    void populatesAuthenticatedAccountPrincipalWhenValidUuidProvided() throws Exception {
        UUID accountId = UUID.randomUUID();
        String body = mockMvc.perform(
                        get(PROBE_PATH)
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .header(USER_ROLE_HEADER, "ROLE_ADMIN"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(body).isEqualTo(accountId + ":ROLE_ADMIN");
    }

    @Test
    void defaultsRoleToRoleUserWhenRoleHeaderMissing() throws Exception {
        UUID accountId = UUID.randomUUID();
        String body = mockMvc.perform(
                        get(PROBE_PATH).header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(body).isEqualTo(accountId + ":ROLE_USER");
    }

    @Test
    void allowsActuatorHealthWithoutIdentityHeaders() throws Exception {
        mockMvc.perform(get(HEALTH_PATH))
                .andExpect(status().isOk());
    }

    @Test
    void returns422ProblemDetailsWhenRequestBodyFailsBeanValidation() throws Exception {
        UUID accountId = UUID.randomUUID();
        mockMvc.perform(
                        post(PROBE_VALIDATE_PATH)
                                .header(ACCOUNT_ID_HEADER, accountId.toString())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{\"name\":\"\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(422))
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"))
                .andExpect(jsonPath("$.type").value("https://errors.symbiolink.io/v1/validation-error"))
                .andExpect(jsonPath("$.instance").value(PROBE_VALIDATE_PATH));
    }

    @Test
    void returns500ProblemDetailsWithoutInternalMessageOnUnexpectedException() throws Exception {
        UUID accountId = UUID.randomUUID();
        String response = mockMvc.perform(
                        get(PROBE_BOOM_PATH).header(ACCOUNT_ID_HEADER, accountId.toString()))
                .andExpect(status().isInternalServerError())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.code").value("ERR_INTERNAL_500"))
                .andExpect(jsonPath("$.detail").value("An unexpected internal error occurred."))
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(response).doesNotContain("secret-sql-error");
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class ProbeControllerConfig {

        record ProbePayload(@NotBlank String name) {
        }

        @RestController
        static class ProbeController {

            @GetMapping(PROBE_PATH)
            String whoAmI(@AuthenticationPrincipal AuthenticatedAccount principal) {
                return principal.accountId() + ":" + principal.role();
            }

            @PostMapping(PROBE_VALIDATE_PATH)
            String validate(@Valid @RequestBody ProbePayload payload) {
                return payload.name();
            }

            @GetMapping(PROBE_BOOM_PATH)
            String boom() {
                throw new IllegalStateException("secret-sql-error");
            }
        }
    }
}
