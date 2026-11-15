package org.mdavila2001.symbiolinkmspayment.presentation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ExpirePendingPaymentsUseCase;
import org.mdavila2001.symbiolinkmspayment.support.RequiresLocalPostgres;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/** The whole HTTP surface through the real security chain, the real use cases and a real PostgreSQL. */
@SpringBootTest
@ActiveProfiles("test")
@RequiresLocalPostgres
class PaymentApiIntegrationTest {

    private static final String CHECKOUT = "/api/v1/payments/checkout-sessions";
    private static final String WEBHOOK = "/api/v1/payments/webhooks/mock";
    private static final String PROBLEM_JSON = "application/problem+json";

    @Autowired private WebApplicationContext context;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ExpirePendingPaymentsUseCase expirePending;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    private static MockHttpServletRequestBuilder asAccount(MockHttpServletRequestBuilder request, UUID account) {
        return request.header("X-Account-Id", account.toString()).header("X-User-Role", "ROLE_USER");
    }

    private ResultActions checkout(UUID account, String plan, String period, String key) throws Exception {
        return mvc.perform(asAccount(post(CHECKOUT), account)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"planCode\":\"" + plan + "\",\"billingPeriod\":\"" + period
                        + "\",\"idempotencyKey\":\"" + key + "\"}"));
    }

    private ResultActions webhook(String signature, String eventId, String sessionId) throws Exception {
        MockHttpServletRequestBuilder request = post(WEBHOOK).contentType(MediaType.APPLICATION_JSON)
                .content("{\"eventId\":\"" + eventId + "\",\"eventType\":\"checkout.session.completed\","
                        + "\"sessionId\":\"" + sessionId + "\",\"paymentId\":\"pi_mock\"}");
        return mvc.perform(signature == null ? request : request.header("X-Payment-Signature", signature));
    }

    @Test
    @DisplayName("Should run the whole flow: checkout, poll, confirm by webhook, plan event in the outbox, replay")
    void shouldRunTheWholeFlow() throws Exception {
        UUID account = UUID.randomUUID();

        String body = checkout(account, "PRO", "ANNUAL", "flow-1").andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.amountMinor").value(9900))
                .andReturn().getResponse().getContentAsString();
        String paymentId = JsonPath.read(body, "$.paymentId");
        String sessionId = JsonPath.read(body, "$.providerSessionId");

        checkout(account, "PRO", "ANNUAL", "flow-1").andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").value(paymentId));

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), account))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));

        String eventId = "evt_" + UUID.randomUUID();
        webhook("mock-test-secret", eventId, sessionId).andExpect(status().isOk());

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), account))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.paidAt").isNotEmpty())
                .andExpect(jsonPath("$.billingPeriod").value("ANNUAL"));

        String event = jdbc.queryForObject(
                "SELECT payload ->> 'eventType' FROM payments_infra.outbox_messages WHERE aggregate_id = ?",
                String.class, paymentId);
        assertThat(event).isEqualTo("payment.succeeded");

        webhook("mock-test-secret", eventId, sessionId).andExpect(status().isOk());
        Integer events = jdbc.queryForObject(
                "SELECT count(*) FROM payments_infra.outbox_messages WHERE aggregate_id = ?", Integer.class, paymentId);
        assertThat(events).isEqualTo(1);
    }

    @Test
    @DisplayName("Should hide a payment from another account and reject unauthenticated calls with problem+json")
    void shouldProtectPayments() throws Exception {
        UUID owner = UUID.randomUUID();
        String body = checkout(owner, "PRO", "MONTHLY", "sec-1").andReturn().getResponse().getContentAsString();
        String paymentId = JsonPath.read(body, "$.paymentId");

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ERR_PAYMENT_NOT_FOUND_404"));

        mvc.perform(post(CHECKOUT).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"PRO\",\"billingPeriod\":\"MONTHLY\",\"idempotencyKey\":\"x\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_UNAUTHENTICATED_401"));
    }

    @Test
    @DisplayName("Should answer 409 to a second open checkout of the same plan and 422 to an invalid body")
    void shouldRejectDuplicatePendingAndInvalidBody() throws Exception {
        UUID account = UUID.randomUUID();
        checkout(account, "PRO", "MONTHLY", "dup-1").andExpect(status().isCreated());

        checkout(account, "PRO", "MONTHLY", "dup-2").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ERR_DUPLICATE_PENDING_PAYMENT_409"));

        mvc.perform(asAccount(post(CHECKOUT), account).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));
    }

    @Test
    @DisplayName("Should refuse a webhook with a missing, wrong or legacy mock_sig_ signature")
    void shouldRefuseBadWebhookSignatures() throws Exception {
        webhook(null, "evt_x", "mock_sess_x").andExpect(status().isBadRequest());
        webhook("wrong", "evt_y", "mock_sess_y").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_WEBHOOK_SIGNATURE_401"));
        webhook("mock_sig_legacy", "evt_z", "mock_sess_z").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_WEBHOOK_SIGNATURE_401"));
    }

    @Test
    @DisplayName("Should answer 400, not 500, to a payment id that is not a UUID")
    void shouldRejectMalformedPaymentId() throws Exception {
        mvc.perform(asAccount(get("/api/v1/payments/not-a-uuid"), UUID.randomUUID()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ERR_MALFORMED_PAYLOAD_400"));
    }

    @Test
    @DisplayName("Should expire an abandoned checkout and let the account start it again")
    void shouldExpireAndUnblockTheAccount() throws Exception {
        UUID account = UUID.randomUUID();
        String body = checkout(account, "PRO", "MONTHLY", "abandon-1").andReturn().getResponse().getContentAsString();
        String paymentId = JsonPath.read(body, "$.paymentId");
        jdbc.update("UPDATE payments_core.payments SET created_at = now() - interval '2 hours' WHERE id = ?::uuid", paymentId);

        checkout(account, "PRO", "MONTHLY", "abandon-2").andExpect(status().isConflict());

        assertThat(expirePending.execute()).isGreaterThanOrEqualTo(1);

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), account))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("EXPIRED"));
        checkout(account, "PRO", "MONTHLY", "abandon-2").andExpect(status().isCreated());
    }
}
