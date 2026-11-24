package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.junit.jupiter.api.Assertions.*;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.HandleGatewayWebhookCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidWebhookSignatureException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.MockPaymentGatewayAdapter;

class HandleGatewayWebhookUseCaseTest {

    private InMemoryPaymentRepository paymentRepository;
    private InMemoryWebhookEventRepository webhookEventRepository;
    private InMemoryOutboxRepository outboxRepository;
    private PaymentGateway paymentGateway;
    private HandleGatewayWebhookUseCase useCase;

    @BeforeEach
    void setUp() {
        paymentRepository = new InMemoryPaymentRepository();
        webhookEventRepository = new InMemoryWebhookEventRepository();
        outboxRepository = new InMemoryOutboxRepository();
        paymentGateway = new MockPaymentGatewayAdapter(
                "http://localhost:4200/dashboard/payments/mock-checkout",
                "mock-secret-123");
        useCase = new HandleGatewayWebhookUseCase(
                paymentRepository,
                webhookEventRepository,
                outboxRepository,
                paymentGateway);
    }

    @Test
    @DisplayName("Should successfully process payment.succeeded and emit outbox event")
    void shouldProcessPaymentSucceeded() {
        Payment payment = Payment.create(
                UUID.randomUUID(), PlanCode.PRO, BillingPeriod.MONTHLY, "mock", "idemp-webhook-1");
        payment.attachCheckoutSession("sess_abc", "http://checkout/url");
        paymentRepository.save(payment);

        HandleGatewayWebhookCommand cmd = new HandleGatewayWebhookCommand(
                "mock",
                "{\"raw\":\"data\"}",
                "mock-secret-123",
                "evt_1",
                "checkout.session.completed",
                "sess_abc",
                "pi_mock_paid",
                null);

        useCase.execute(cmd);

        Payment updated = paymentRepository.findByProviderSessionId("mock", "sess_abc").orElseThrow();
        assertEquals(PaymentStatus.SUCCEEDED, updated.status());
        assertNotNull(updated.paidAt());
        assertEquals("pi_mock_paid", updated.providerPaymentId());

        assertEquals(1, outboxRepository.messages.size());
        assertEquals("payment.succeeded", outboxRepository.messages.get(0).eventType());
    }

    @Test
    @DisplayName("Should reject webhook with invalid signature")
    void shouldRejectInvalidSignature() {
        HandleGatewayWebhookCommand cmd = new HandleGatewayWebhookCommand(
                "mock",
                "{\"raw\":\"data\"}",
                "wrong-signature",
                "evt_2",
                "checkout.session.completed",
                "sess_xyz",
                "pi_999",
                null);

        assertThrows(InvalidWebhookSignatureException.class, () -> useCase.execute(cmd));
    }

    @Test
    @DisplayName("Should be idempotent when duplicate webhook event arrives")
    void shouldBeIdempotentOnDuplicateEvent() {
        Payment payment = Payment.create(
                UUID.randomUUID(), PlanCode.PRO, BillingPeriod.MONTHLY, "mock", "idemp-dup");
        payment.attachCheckoutSession("sess_dup", "http://checkout/dup");
        paymentRepository.save(payment);

        HandleGatewayWebhookCommand cmd = new HandleGatewayWebhookCommand(
                "mock",
                "{\"raw\":\"data\"}",
                "mock-secret-123",
                "evt_dup",
                "checkout.session.completed",
                "sess_dup",
                "pi_dup",
                null);

        useCase.execute(cmd);
        useCase.execute(cmd); // duplicate invocation

        assertEquals(1, outboxRepository.messages.size());
    }

    @Test
    @DisplayName("Should still process an event whose earlier delivery registered it but failed before finishing")
    void shouldProcessOnRetryAfterAFailedFirstDelivery() {
        HandleGatewayWebhookCommand cmd = new HandleGatewayWebhookCommand(
                "mock", "{\"raw\":\"data\"}", "mock-secret-123", "evt_retry",
                "checkout.session.completed", "sess_retry", "pi_retry", null);

        // First delivery: the payment is not there yet. The event gets registered, then processing fails.
        org.junit.jupiter.api.Assertions.assertThrows(
                PaymentNotFoundException.class, () -> useCase.execute(cmd));
        assertFalse(webhookEventRepository.isProcessed("mock", "evt_retry"));

        // The payment shows up and the provider retries the SAME event: it must be processed, not swallowed.
        Payment payment = Payment.create(
                UUID.randomUUID(), PlanCode.PRO, BillingPeriod.MONTHLY, "mock", "idemp-retry");
        payment.attachCheckoutSession("sess_retry", "http://checkout/url");
        paymentRepository.save(payment);

        useCase.execute(cmd);

        assertEquals(PaymentStatus.SUCCEEDED, paymentRepository.findById(payment.id()).orElseThrow().status());
        assertTrue(webhookEventRepository.isProcessed("mock", "evt_retry"));
        assertEquals(1, outboxRepository.lockPendingBatch(10).size());
    }

    private static class InMemoryPaymentRepository implements PaymentRepository {
        private final Map<UUID, Payment> storage = new HashMap<>();

        @Override
        public Optional<Payment> findById(UUID id) { return Optional.ofNullable(storage.get(id)); }
        @Override
        public Optional<Payment> findByIdAndAccountId(UUID id, UUID accountId) {
            return findById(id).filter(p -> p.isOwnedBy(accountId));
        }
        @Override
        public Optional<Payment> findLatestByAccountId(UUID accountId) {
            return storage.values().stream()
                    .filter(p -> p.isOwnedBy(accountId))
                    .max(java.util.Comparator.comparing(Payment::createdAt).thenComparing(Payment::id));
        }
        @Override
        public Optional<Payment> findLatestByAccountIdAndStatus(UUID accountId, PaymentStatus status) {
            return storage.values().stream()
                    .filter(p -> p.isOwnedBy(accountId) && p.status() == status)
                    .max(java.util.Comparator.comparing(Payment::createdAt).thenComparing(Payment::id));
        }
        @Override
        public Optional<Payment> findByAccountIdAndIdempotencyKey(UUID accountId, String key) {
            return storage.values().stream().filter(p -> p.isOwnedBy(accountId) && p.idempotencyKey().equals(key)).findFirst();
        }
        @Override
        public Optional<Payment> findByProviderSessionId(String provider, String sessionId) {
            return storage.values().stream().filter(p -> p.provider().equals(provider) && sessionId.equals(p.providerSessionId())).findFirst();
        }
        @Override
        public Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode) {
            return storage.values().stream().filter(p -> p.isOwnedBy(accountId) && p.planCode() == planCode && p.status() == PaymentStatus.PENDING).findFirst();
        }
        @Override
        public java.util.List<Payment> findPendingCreatedBefore(java.time.Instant cutoff, int limit) {
            return storage.values().stream()
                    .filter(p -> p.status() == PaymentStatus.PENDING && p.createdAt().isBefore(cutoff))
                    .limit(limit)
                    .toList();
        }

        @Override
        public Payment save(Payment payment) {
            storage.put(payment.id(), payment);
            return payment;
        }
    }

    private static class InMemoryWebhookEventRepository implements WebhookEventRepository {
        private final Set<String> registered = new HashSet<>();
        private final Set<String> processed = new HashSet<>();

        @Override
        public boolean registerEvent(String provider, String eventId, String type, String payload) {
            return registered.add(provider + ":" + eventId);
        }
        @Override
        public void markProcessed(String provider, String eventId) {
            processed.add(provider + ":" + eventId);
        }
        @Override
        public boolean isProcessed(String provider, String eventId) {
            return processed.contains(provider + ":" + eventId);
        }
    }

    private static class InMemoryOutboxRepository implements OutboxRepository {
        private final List<OutboxMessage> messages = new ArrayList<>();
        @Override
        public void save(OutboxMessage message) { messages.add(message); }
        @Override
        public List<OutboxMessage> lockPendingBatch(int limit) { return messages; }
        @Override
        public void markPublished(java.util.UUID id, java.time.Instant publishedAt) { }
        @Override
        public void recordFailedAttempt(java.util.UUID id) { }
    }
}

