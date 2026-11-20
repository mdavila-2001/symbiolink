package org.mdavila2001.symbiolinkmspayment.presentation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ExpirePendingPaymentsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.PublishOutboxMessagesUseCase;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.RequiresLocalPostgres;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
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
@Import(PaymentApiIntegrationTest.BarrierRepositoryConfig.class)
class PaymentApiIntegrationTest {

    private static final String CHECKOUT = "/api/v1/payments/checkout-sessions";
    private static final String WEBHOOK = "/api/v1/payments/webhooks/mock";
    private static final String PLAN_PAYMENT_QUEUE = "plan.payment-result.queue";
    private static final String PROBLEM_JSON = "application/problem+json";
    private static final AtomicReference<Consumer<Payment>> AFTER_READ_BARRIER = new AtomicReference<>();

    @Autowired private WebApplicationContext context;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ExpirePendingPaymentsUseCase expirePending;
    @Autowired private PublishOutboxMessagesUseCase outboxRelay;
    @Autowired private RabbitTemplate rabbitTemplate;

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

        String body = checkout(account, "PRO", "MONTHLY", "flow-1").andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.amountMinor").value(999))
                .andReturn().getResponse().getContentAsString();
        String paymentId = JsonPath.read(body, "$.paymentId");
        String sessionId = JsonPath.read(body, "$.providerSessionId");

        checkout(account, "PRO", "MONTHLY", "flow-1").andExpect(status().isCreated())
                .andExpect(jsonPath("$.paymentId").value(paymentId));

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), account))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"));

        String eventId = "evt_" + UUID.randomUUID();
        webhook("mock-test-secret", eventId, sessionId).andExpect(status().isOk());

        mvc.perform(asAccount(get("/api/v1/payments/" + paymentId), account))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCEEDED"))
                .andExpect(jsonPath("$.paidAt").isNotEmpty())
                .andExpect(jsonPath("$.billingPeriod").value("MONTHLY"));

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
    @DisplayName("Should answer 422 to an ANNUAL checkout: only one calendar month is sold per payment")
    void shouldRejectAnnualCheckout() throws Exception {
        UUID account = UUID.randomUUID();

        checkout(account, "PRO", "ANNUAL", "annual-1").andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.code").value("ERR_VALIDATION_422"));

        Integer payments = jdbc.queryForObject(
                "SELECT count(*) FROM payments_core.payments WHERE account_id = ?", Integer.class, account);
        assertThat(payments).isZero();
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

    @Test
    @DisplayName("Should refund 666 cents on 10-day-old 999-cent payment, reject duplicate/IDOR, and relay payment.refunded to RabbitMQ")
    void shouldRefundProratedAndPublishToRabbitMq() throws Exception {
        UUID account = UUID.randomUUID();
        String paymentId = createSucceededMonthlyProPayment(account, "refund-flow-1");
        jdbc.update("UPDATE payments_core.payments SET paid_at = now() - interval '10 days' WHERE id = ?::uuid", paymentId);
        drainPlanQueue();

        mvc.perform(asAccount(post("/api/v1/payments/" + paymentId + "/refund"), UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ERR_PAYMENT_NOT_FOUND_404"));

        mvc.perform(asAccount(post("/api/v1/payments/" + paymentId + "/refund"), account))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REFUNDED"))
                .andExpect(jsonPath("$.amountMinor").value(999))
                .andExpect(jsonPath("$.refundedAmountMinor").value(666));

        mvc.perform(asAccount(post("/api/v1/payments/" + paymentId + "/refund"), account))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_PAYMENT_STATE_409"));

        assertThat(outboxRelay.publishPendingBatch()).isGreaterThanOrEqualTo(1);
        String publishedJson = receiveRefundEventForPayment(paymentId);
        assertThat((String) JsonPath.read(publishedJson, "$.eventType")).isEqualTo("payment.refunded");
        assertThat(((Number) JsonPath.read(publishedJson, "$.amountMinor")).longValue()).isEqualTo(999L);
        assertThat(((Number) JsonPath.read(publishedJson, "$.refundedAmountMinor")).longValue()).isEqualTo(666L);
        assertThat((String) JsonPath.read(publishedJson, "$.status")).isEqualTo("REFUNDED");
        assertThat((String) JsonPath.read(publishedJson, "$.occurredAt")).isNotBlank();
    }

    @Test
    @DisplayName("Should force two concurrent refund transactions through a read-write barrier so @Version rejects one with 409")
    void shouldHandleConcurrentRefundRequestsSafely() throws Exception {
        UUID account = UUID.randomUUID();
        String paymentId = createSucceededMonthlyProPayment(account, "refund-conc-1");
        UUID targetId = UUID.fromString(paymentId);
        List<PaymentStatus> readStatuses = new CopyOnWriteArrayList<>();
        List<Long> readVersions = new CopyOnWriteArrayList<>();
        CyclicBarrier barrier = new CyclicBarrier(2);
        AFTER_READ_BARRIER.set(loaded -> awaitMidTransactionBarrier(loaded, targetId, readStatuses, readVersions, barrier));

        try {
            CompletableFuture<Integer> first = CompletableFuture.supplyAsync(() -> callRefund(account, paymentId));
            CompletableFuture<Integer> second = CompletableFuture.supplyAsync(() -> callRefund(account, paymentId));

            List<Integer> statuses = List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS));
            assertThat(statuses).containsExactlyInAnyOrder(200, 409);
        } finally {
            AFTER_READ_BARRIER.set(null);
        }

        assertThat(readStatuses).containsExactly(PaymentStatus.SUCCEEDED, PaymentStatus.SUCCEEDED);
        assertThat(readVersions).hasSize(2).containsOnly(readVersions.getFirst());
        assertSingleCommittedRefundState(paymentId, readVersions.getFirst() + 1L);
    }

    @Test
    @DisplayName("Should recover the latest SUCCEEDED payment via /payments/latest even after a newer FAILED attempt and isolate accounts")
    void shouldReturnLatestSucceededPaymentViaEndpoint() throws Exception {
        UUID account = UUID.randomUUID();
        String succeededId = createSucceededMonthlyProPayment(account, "latest-ok");

        String failedBody = checkout(account, "ENTERPRISE", "MONTHLY", "latest-fail")
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String failedId = JsonPath.read(failedBody, "$.paymentId");
        mvc.perform(asAccount(post("/api/v1/payments/" + failedId + "/mock-outcome"), account)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"outcome\":\"FAILED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FAILED"));

        mvc.perform(asAccount(get("/api/v1/payments/latest").param("status", "SUCCEEDED"), account))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paymentId").value(succeededId))
                .andExpect(jsonPath("$.status").value("SUCCEEDED"));

        mvc.perform(asAccount(get("/api/v1/payments/latest").param("status", "SUCCEEDED"), UUID.randomUUID()))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ERR_PAYMENT_NOT_FOUND_404"));
    }

    private void assertSingleCommittedRefundState(String paymentId, long expectedVersion) {
        Integer refundEvents = jdbc.queryForObject(
                "SELECT count(*) FROM payments_infra.outbox_messages WHERE aggregate_id = ? AND event_type = 'payment.refunded'",
                Integer.class,
                paymentId);
        assertThat(refundEvents).isEqualTo(1);

        String finalStatus = jdbc.queryForObject(
                "SELECT status FROM payments_core.payments WHERE id = ?::uuid", String.class, paymentId);
        Long finalRefunded = jdbc.queryForObject(
                "SELECT refunded_amount_minor FROM payments_core.payments WHERE id = ?::uuid", Long.class, paymentId);
        Long finalVersion = jdbc.queryForObject(
                "SELECT version FROM payments_core.payments WHERE id = ?::uuid", Long.class, paymentId);
        assertThat(finalStatus).isEqualTo("REFUNDED");
        assertThat(finalRefunded).isEqualTo(999L);
        assertThat(finalVersion).isEqualTo(expectedVersion);
    }

    private static void awaitMidTransactionBarrier(
            Payment loaded,
            UUID targetId,
            List<PaymentStatus> readStatuses,
            List<Long> readVersions,
            CyclicBarrier barrier) {
        if (!loaded.id().equals(targetId)) {
            return;
        }
        readStatuses.add(loaded.status());
        readVersions.add(loaded.version());
        try {
            barrier.await(5, TimeUnit.SECONDS);
        } catch (Exception ex) {
            throw new IllegalStateException("Barrier timed out waiting for concurrent transaction", ex);
        }
    }

    private String createSucceededMonthlyProPayment(UUID account, String idempotencyKey) throws Exception {
        String body = checkout(account, "PRO", "MONTHLY", idempotencyKey)
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String paymentId = JsonPath.read(body, "$.paymentId");
        String sessionId = JsonPath.read(body, "$.providerSessionId");
        webhook("mock-test-secret", "evt_" + UUID.randomUUID(), sessionId).andExpect(status().isOk());
        return paymentId;
    }

    private int callRefund(UUID account, String paymentId) {
        try {
            return mvc.perform(asAccount(post("/api/v1/payments/" + paymentId + "/refund"), account))
                    .andReturn().getResponse().getStatus();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    @TestConfiguration
    static class BarrierRepositoryConfig {
        @Bean
        static BeanPostProcessor paymentRepositoryBarrierPostProcessor() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
                    if (bean instanceof PaymentRepository delegate) {
                        return new BarrierPaymentRepository(delegate);
                    }
                    return bean;
                }
            };
        }
    }

    private record BarrierPaymentRepository(PaymentRepository delegate) implements PaymentRepository {
        @Override
        public Optional<Payment> findById(UUID id) {
            return delegate.findById(id);
        }

        @Override
        public Optional<Payment> findByIdAndAccountId(UUID id, UUID accountId) {
            Optional<Payment> loaded = delegate.findByIdAndAccountId(id, accountId);
            Consumer<Payment> hook = AFTER_READ_BARRIER.get();
            if (hook != null && loaded.isPresent()) {
                hook.accept(loaded.get());
            }
            return loaded;
        }

        @Override
        public Optional<Payment> findLatestByAccountId(UUID accountId) {
            return delegate.findLatestByAccountId(accountId);
        }

        @Override
        public Optional<Payment> findLatestByAccountIdAndStatus(UUID accountId, PaymentStatus status) {
            return delegate.findLatestByAccountIdAndStatus(accountId, status);
        }

        @Override
        public Optional<Payment> findByAccountIdAndIdempotencyKey(UUID accountId, String idempotencyKey) {
            return delegate.findByAccountIdAndIdempotencyKey(accountId, idempotencyKey);
        }

        @Override
        public Optional<Payment> findByProviderSessionId(String provider, String sessionId) {
            return delegate.findByProviderSessionId(provider, sessionId);
        }

        @Override
        public Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode) {
            return delegate.findPendingByAccountAndPlan(accountId, planCode);
        }

        @Override
        public List<Payment> findPendingCreatedBefore(Instant cutoff, int limit) {
            return delegate.findPendingCreatedBefore(cutoff, limit);
        }

        @Override
        public Payment save(Payment payment) {
            return delegate.save(payment);
        }
    }

    private void drainPlanQueue() {
        while (rabbitTemplate.receive(PLAN_PAYMENT_QUEUE) != null) {
            // drain previous messages
        }
    }

    private String receiveRefundEventForPayment(String paymentId) {
        for (int i = 0; i < 20; i++) {
            Message msg = rabbitTemplate.receive(PLAN_PAYMENT_QUEUE, 2000);
            assertThat(msg).isNotNull();
            String json = new String(msg.getBody(), StandardCharsets.UTF_8);
            if (json.contains(paymentId) && json.contains("\"payment.refunded\"")) {
                return json;
            }
        }
        throw new AssertionError("Did not receive payment.refunded for " + paymentId);
    }
}
