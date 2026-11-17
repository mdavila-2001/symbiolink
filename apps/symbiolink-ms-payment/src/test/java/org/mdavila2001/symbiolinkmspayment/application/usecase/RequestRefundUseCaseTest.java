package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.RequestRefundCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Money;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.domain.state.SucceededState;
import org.mdavila2001.symbiolinkmspayment.infrastructure.messaging.JacksonPaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;
import tools.jackson.databind.json.JsonMapper;

class RequestRefundUseCaseTest {

    private static final Instant PAID_AT = Instant.parse("2026-11-01T12:00:00Z");
    private static final Duration FULL_WINDOW = Duration.ofHours(48);

    private InMemoryPaymentRepository paymentRepository;
    private RecordingOutboxRepository outboxRepository;
    private PaymentOutcomeRecorder recorder;

    @BeforeEach
    void setUp() {
        paymentRepository = new InMemoryPaymentRepository();
        outboxRepository = new RecordingOutboxRepository();
        JacksonPaymentEventSerializer serializer =
                new JacksonPaymentEventSerializer(JsonMapper.builder().build());
        recorder = new PaymentOutcomeRecorder(outboxRepository, serializer);
    }

    private RequestRefundUseCase useCaseAt(Instant now) {
        return new RequestRefundUseCase(
                paymentRepository,
                recorder,
                FULL_WINDOW,
                Clock.fixed(now, ZoneOffset.UTC));
    }

    @Test
    @DisplayName("Should refund 100% before 48h and at exact 48h boundary and emit payment.refunded")
    void shouldRefundFullAmountWithinAndAtExact48Hours() {
        UUID accountId = UUID.randomUUID();
        Payment oneDayOld = paymentRepository.save(PaymentFixtures.succeededPaidAt(accountId, "ref-1d", PAID_AT));

        PaymentStatusResult result1 = useCaseAt(PAID_AT.plus(Duration.ofDays(1)))
                .execute(new RequestRefundCommand(oneDayOld.id(), accountId));

        assertEquals(PaymentStatus.REFUNDED, result1.status());
        assertEquals(999L, result1.amountMinor());
        assertEquals(999L, result1.refundedAmountMinor());
        assertEquals(1, outboxRepository.saved.size());
        OutboxMessage event1 = outboxRepository.saved.getFirst();
        assertEquals("payment.refunded", event1.eventType());
        assertTrue(event1.payload().contains("\"refundedAmountMinor\":999"));
        assertTrue(event1.payload().contains("\"status\":\"REFUNDED\""));

        Payment exact48h = paymentRepository.save(PaymentFixtures.succeededPaidAt(accountId, "ref-48h", PAID_AT));
        PaymentStatusResult result2 = useCaseAt(PAID_AT.plus(Duration.ofHours(48)))
                .execute(new RequestRefundCommand(exact48h.id(), accountId));

        assertEquals(PaymentStatus.REFUNDED, result2.status());
        assertEquals(999L, result2.refundedAmountMinor());
        assertEquals(2, outboxRepository.saved.size());
    }

    @Test
    @DisplayName("Should prorate 999 cents with 10 days used to 666 cents and emit payment.refunded")
    void shouldProrateTenDaysUsedTo666Cents() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.succeededPaidAt(accountId, "ref-10d", PAID_AT));

        PaymentStatusResult result = useCaseAt(PAID_AT.plus(Duration.ofDays(10)))
                .execute(new RequestRefundCommand(payment.id(), accountId));

        assertEquals(PaymentStatus.REFUNDED, result.status());
        assertEquals(999L, result.amountMinor());
        assertEquals(666L, result.refundedAmountMinor());
        assertEquals(1, outboxRepository.saved.size());
        OutboxMessage event = outboxRepository.saved.getFirst();
        assertEquals("payment.refunded", event.eventType());
        assertTrue(event.payload().contains("\"amountMinor\":999"));
        assertTrue(event.payload().contains("\"refundedAmountMinor\":666"));
    }

    @Test
    @DisplayName("Should reject refund at exact 30 days, day 31, or when calculated amount is zero")
    void shouldRejectAtDay30Day31OrZeroRefund() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.succeededPaidAt(accountId, "ref-30d", PAID_AT));
        RequestRefundCommand cmd = new RequestRefundCommand(payment.id(), accountId);

        RequestRefundUseCase atDay30 = useCaseAt(PAID_AT.plus(Duration.ofDays(30)));
        assertThrows(InvalidPaymentStateException.class, () -> atDay30.execute(cmd));

        RequestRefundUseCase atDay31 = useCaseAt(PAID_AT.plus(Duration.ofDays(31)));
        assertThrows(InvalidPaymentStateException.class, () -> atDay31.execute(cmd));

        Payment tiny = paymentRepository.save(
                PaymentFixtures.succeededWithAmountPaidAt(accountId, "ref-tiny", 1L, PAID_AT));
        RequestRefundCommand tinyCmd = new RequestRefundCommand(tiny.id(), accountId);
        RequestRefundUseCase atDay10 = useCaseAt(PAID_AT.plus(Duration.ofDays(10)));
        assertThrows(InvalidPaymentStateException.class, () -> atDay10.execute(tinyCmd));

        assertTrue(outboxRepository.saved.isEmpty());
    }

    @Test
    @DisplayName("Should reject PENDING, FAILED, CANCELED, EXPIRED, REFUNDED or SUCCEEDED without paidAt")
    void shouldRejectInvalidStatesAndMissingPaidAt() {
        UUID accountId = UUID.randomUUID();
        RequestRefundUseCase useCase = useCaseAt(PAID_AT.plus(Duration.ofHours(12)));

        Payment pending = paymentRepository.save(PaymentFixtures.pending(accountId, "s-pend"));
        RequestRefundCommand pendingCmd = new RequestRefundCommand(pending.id(), accountId);
        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(pendingCmd));

        Payment failed = PaymentFixtures.pending(accountId, "s-fail");
        failed.markFailed("DECLINED");
        paymentRepository.save(failed);
        RequestRefundCommand failedCmd = new RequestRefundCommand(failed.id(), accountId);
        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(failedCmd));

        Payment canceled = PaymentFixtures.pending(accountId, "s-canc");
        canceled.markCanceled();
        paymentRepository.save(canceled);
        RequestRefundCommand canceledCmd = new RequestRefundCommand(canceled.id(), accountId);
        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(canceledCmd));

        Payment expired = PaymentFixtures.pending(accountId, "s-exp");
        expired.markExpired();
        paymentRepository.save(expired);
        RequestRefundCommand expiredCmd = new RequestRefundCommand(expired.id(), accountId);
        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(expiredCmd));

        Payment noPaidAt = paymentRepository.save(new Payment(
                UUID.randomUUID(),
                accountId,
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                Money.ofUsd(999L),
                null,
                new SucceededState(),
                "mock",
                "sess_1",
                "pi_1",
                null,
                "s-nopaid",
                null,
                1L,
                null,
                PAID_AT,
                PAID_AT));
        RequestRefundCommand noPaidAtCmd = new RequestRefundCommand(noPaidAt.id(), accountId);
        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(noPaidAtCmd));

        assertTrue(outboxRepository.saved.isEmpty());
    }

    @Test
    @DisplayName("Should enforce anti-IDOR and reject second sequential refund request without duplicate event")
    void shouldEnforceAntiIdorAndRejectDuplicateSequentialRefund() {
        UUID ownerId = UUID.randomUUID();
        UUID strangerId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.succeededPaidAt(ownerId, "ref-sec", PAID_AT));
        RequestRefundUseCase useCase = useCaseAt(PAID_AT.plus(Duration.ofDays(10)));

        RequestRefundCommand strangerCmd = new RequestRefundCommand(payment.id(), strangerId);
        assertThrows(PaymentNotFoundException.class, () -> useCase.execute(strangerCmd));
        assertTrue(outboxRepository.saved.isEmpty());

        RequestRefundCommand ownerCmd = new RequestRefundCommand(payment.id(), ownerId);
        PaymentStatusResult first = useCase.execute(ownerCmd);
        assertEquals(PaymentStatus.REFUNDED, first.status());
        assertEquals(666L, first.refundedAmountMinor());
        assertEquals(1, outboxRepository.saved.size());

        assertThrows(InvalidPaymentStateException.class, () -> useCase.execute(ownerCmd));
        assertEquals(1, outboxRepository.saved.size());
    }

    @Test
    @DisplayName("Should leave payment SUCCEEDED if outbox write fails")
    void shouldKeepPaymentSucceededWhenOutboxWriteFails() {
        UUID accountId = UUID.randomUUID();
        Payment payment = paymentRepository.save(PaymentFixtures.succeededPaidAt(accountId, "ref-outbox-fail", PAID_AT));
        outboxRepository.failOnSave = true;
        RequestRefundUseCase useCase = useCaseAt(PAID_AT.plus(Duration.ofHours(24)));
        RequestRefundCommand cmd = new RequestRefundCommand(payment.id(), accountId);

        assertThrows( IllegalStateException.class, () -> useCase.execute(cmd));

        Payment stored = paymentRepository.findById(payment.id()).orElseThrow();
        assertEquals(PaymentStatus.SUCCEEDED, stored.status());
        assertNull(stored.refundedAmountMinor());
    }

    private static final class RecordingOutboxRepository implements OutboxRepository {
        private final List<OutboxMessage> saved = new ArrayList<>();
        private boolean failOnSave;

        @Override
        public void save(OutboxMessage message) {
            if (failOnSave) {
                throw new IllegalStateException("Simulated outbox write failure");
            }
            saved.add(message);
        }

        @Override
        public List<OutboxMessage> lockPendingBatch(int limit) {
            return List.of();
        }

        @Override
        public void markPublished(UUID id, Instant publishedAt) {
            // unused in unit test
        }

        @Override
        public void recordFailedAttempt(UUID id) {
            // unused in unit test
        }
    }
}
