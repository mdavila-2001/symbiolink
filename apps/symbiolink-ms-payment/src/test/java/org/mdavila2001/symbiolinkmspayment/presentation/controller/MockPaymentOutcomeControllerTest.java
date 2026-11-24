package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.usecase.PaymentOutcomeRecorder;
import org.mdavila2001.symbiolinkmspayment.application.usecase.SimulateMockOutcomeUseCase;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.HmacCardFingerprintHasher;
import org.mdavila2001.symbiolinkmspayment.infrastructure.messaging.JacksonPaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.infrastructure.security.GatewayIdentityFilter;
import org.mdavila2001.symbiolinkmspayment.presentation.handler.GlobalExceptionHandler;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryBlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.method.annotation.AuthenticationPrincipalArgumentResolver;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.json.JsonMapper;

class MockPaymentOutcomeControllerTest {

    private InMemoryPaymentRepository paymentRepository;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        paymentRepository = new InMemoryPaymentRepository();
        PaymentOutcomeRecorder recorder = new PaymentOutcomeRecorder(
                new NoOpOutboxRepository(),
                new JacksonPaymentEventSerializer(JsonMapper.builder().build()));
        MockPaymentOutcomeController controller = new MockPaymentOutcomeController(
                new SimulateMockOutcomeUseCase(
                        paymentRepository,
                        recorder,
                        new InMemoryBlockedCardRepository(),
                        new InMemoryPaymentErrorLogRepository(),
                        new HmacCardFingerprintHasher("unit-test-card-secret-32-chars!!"),
                        Clock.systemUTC()));
        mvc = MockMvcBuilders.standaloneSetup(controller)
                .addFilters(new GatewayIdentityFilter())
                .setCustomArgumentResolvers(new AuthenticationPrincipalArgumentResolver())
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Should return 200 SUCCEEDED for owning account and 404 anti-IDOR for another account")
    void shouldSimulateOutcomeWithAntiIdor() throws Exception {
        UUID ownerId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.pending(ownerId, "ctrl-1"));

        mvc.perform(post("/api/v1/payments/{id}/mock-outcome", payment.id())
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, strangerId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_USER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"SUCCEEDED\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ERR_PAYMENT_NOT_FOUND_404"));

        mvc.perform(post("/api/v1/payments/{id}/mock-outcome", payment.id())
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, ownerId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_USER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"SUCCEEDED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SUCCEEDED"));
    }

    @Test
    @DisplayName("Should return 409 when payment is no longer PENDING")
    void shouldReturn409OnSettledPayment() throws Exception {
        UUID ownerId = UUID.randomUUID();
        Payment payment = PaymentFixtures.pending(ownerId, "ctrl-2");
        payment.markCanceled();
        paymentRepository.save(payment);

        mvc.perform(post("/api/v1/payments/{id}/mock-outcome", payment.id())
                        .header(GatewayIdentityFilter.ACCOUNT_ID_HEADER, ownerId.toString())
                        .header(GatewayIdentityFilter.USER_ROLE_HEADER, "ROLE_USER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"FAILED\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ERR_INVALID_PAYMENT_STATE_409"));
    }

    private static final class NoOpOutboxRepository implements OutboxRepository {
        @Override
        public void save(OutboxMessage message) {}

        @Override
        public List<OutboxMessage> lockPendingBatch(int limit) { return List.of(); }

        @Override
        public void markPublished(UUID id, Instant publishedAt) {}

        @Override
        public void recordFailedAttempt(UUID id) {}
    }
}
