package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.junit.jupiter.api.Assertions.*;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionCommand;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.DuplicatePendingPaymentException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.MockPaymentGatewayAdapter;

class CreateCheckoutSessionUseCaseTest {

    private InMemoryPaymentRepository paymentRepository;
    private PaymentGateway paymentGateway;
    private CreateCheckoutSessionUseCase useCase;

    @BeforeEach
    void setUp() {
        paymentRepository = new InMemoryPaymentRepository();
        paymentGateway = new MockPaymentGatewayAdapter(
                "http://localhost:4200/dashboard/payments/mock-checkout",
                "mock-secret-key");
        useCase = new CreateCheckoutSessionUseCase(paymentRepository, paymentGateway, "mock");
    }

    @Test
    @DisplayName("Should successfully create a new checkout session")
    void shouldCreateNewCheckoutSession() {
        UUID accountId = UUID.randomUUID();
        CreateCheckoutSessionCommand cmd = new CreateCheckoutSessionCommand(
                accountId, PlanCode.PRO, BillingPeriod.MONTHLY, "idemp-test-1");

        CreateCheckoutSessionResult result = useCase.execute(cmd);

        assertNotNull(result.paymentId());
        assertEquals(PlanCode.PRO, result.planCode());
        assertEquals(999L, result.amountMinor());
        assertEquals(PaymentStatus.PENDING, result.status());
        assertTrue(result.checkoutUrl().contains("session_id="));
        assertTrue(result.checkoutUrl().contains("mock-checkout"));
    }

    @Test
    @DisplayName("Should return existing payment when idempotency key matches")
    void shouldReturnExistingOnIdempotencyKey() {
        UUID accountId = UUID.randomUUID();
        CreateCheckoutSessionCommand cmd = new CreateCheckoutSessionCommand(
                accountId, PlanCode.PRO, BillingPeriod.MONTHLY, "idemp-repeat");

        CreateCheckoutSessionResult first = useCase.execute(cmd);
        CreateCheckoutSessionResult second = useCase.execute(cmd);

        assertEquals(first.paymentId(), second.paymentId());
        assertEquals(first.checkoutUrl(), second.checkoutUrl());
    }

    @Test
    @DisplayName("Should prevent duplicate PENDING payments for the same account and plan")
    void shouldThrowWhenPendingAlreadyExists() {
        UUID accountId = UUID.randomUUID();
        CreateCheckoutSessionCommand cmd1 = new CreateCheckoutSessionCommand(
                accountId, PlanCode.PRO, BillingPeriod.MONTHLY, "idemp-key-1");
        CreateCheckoutSessionCommand cmd2 = new CreateCheckoutSessionCommand(
                accountId, PlanCode.PRO, BillingPeriod.ANNUAL, "idemp-key-2");

        useCase.execute(cmd1);

        assertThrows(DuplicatePendingPaymentException.class, () -> useCase.execute(cmd2));
    }

    private static class InMemoryPaymentRepository implements PaymentRepository {
        private final Map<UUID, Payment> storage = new HashMap<>();

        @Override
        public Optional<Payment> findById(UUID id) {
            return Optional.ofNullable(storage.get(id));
        }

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
            return storage.values().stream()
                    .filter(p -> p.isOwnedBy(accountId) && p.idempotencyKey().equals(key))
                    .findFirst();
        }

        @Override
        public Optional<Payment> findByProviderSessionId(String provider, String sessionId) {
            return storage.values().stream()
                    .filter(p -> p.provider().equals(provider) && sessionId.equals(p.providerSessionId()))
                    .findFirst();
        }

        @Override
        public Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode) {
            return storage.values().stream()
                    .filter(p -> p.isOwnedBy(accountId)
                            && p.planCode() == planCode
                            && p.status() == PaymentStatus.PENDING)
                    .findFirst();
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
}

