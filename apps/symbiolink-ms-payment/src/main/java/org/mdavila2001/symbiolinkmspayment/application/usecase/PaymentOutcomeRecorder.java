package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentResultEventPayload;
import org.mdavila2001.symbiolinkmspayment.application.port.PaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.domain.model.Money;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;

/**
 * Shared transition and outbox emission helper for payment outcomes (webhooks, mock simulation and refunds).
 */
public class PaymentOutcomeRecorder {

    public static final String EVENT_SUCCEEDED = "payment.succeeded";
    public static final String EVENT_FAILED = "payment.failed";
    public static final String EVENT_REFUNDED = "payment.refunded";
    private static final String PAYMENT_AGGREGATE = "Payment";
    private static final String DEFAULT_FAILURE_REASON = "CARD_DECLINED";

    private final OutboxRepository outboxRepository;
    private final PaymentEventSerializer eventSerializer;
    private final Clock clock;

    public PaymentOutcomeRecorder(
            OutboxRepository outboxRepository,
            PaymentEventSerializer eventSerializer) {
        this(outboxRepository, eventSerializer, Clock.systemUTC());
    }

    public PaymentOutcomeRecorder(
            OutboxRepository outboxRepository,
            PaymentEventSerializer eventSerializer,
            Clock clock) {
        this.outboxRepository = Objects.requireNonNull(outboxRepository, "outboxRepository must not be null");
        this.eventSerializer = Objects.requireNonNull(eventSerializer, "eventSerializer must not be null");
        this.clock = Objects.requireNonNull(clock, "clock must not be null");
    }

    /**
     * The event is emitted only on the PENDING -> SUCCEEDED transition. A repeated confirmation (two gateway
     * events for one payment, or a retried mock-outcome) would otherwise publish a new payment.succeeded with a
     * new eventId and occurredAt, which ms-plan cannot tell apart from a new payment.
     */
    public void recordSucceeded(Payment payment, String providerPaymentId) {
        boolean firstConfirmation = payment.status() != PaymentStatus.SUCCEEDED;
        payment.markSucceeded(providerPaymentId);
        if (firstConfirmation) {
            saveOutboxEvent(payment, EVENT_SUCCEEDED, clock.instant());
        }
    }

    public void recordFailed(Payment payment, String failureReason) {
        String reason = (failureReason != null && !failureReason.isBlank())
                ? failureReason
                : DEFAULT_FAILURE_REASON;
        boolean firstFailure = payment.status() != PaymentStatus.FAILED;
        payment.markFailed(reason);
        if (firstFailure) {
            saveOutboxEvent(payment, EVENT_FAILED, clock.instant());
        }
    }

    public void recordRefunded(Payment payment, Instant now, Duration fullRefundWindow) {
        Money refundMoney = payment.calculateRefund(now, fullRefundWindow);
        PaymentResultEventPayload payload = new PaymentResultEventPayload(
                UUID.randomUUID(),
                EVENT_REFUNDED,
                payment.id(),
                payment.accountId(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                refundMoney.amountMinor(),
                payment.money().currency(),
                PaymentStatus.REFUNDED,
                now);
        String json = eventSerializer.serialize(payload);
        outboxRepository.save(OutboxMessage.create(PAYMENT_AGGREGATE, payment.id().toString(), EVENT_REFUNDED, json));
        payment.refund(now, fullRefundWindow);
    }

    private void saveOutboxEvent(Payment payment, String eventType, Instant occurredAt) {
        PaymentResultEventPayload payload = new PaymentResultEventPayload(
                UUID.randomUUID(),
                eventType,
                payment.id(),
                payment.accountId(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.refundedAmountMinor(),
                payment.money().currency(),
                payment.status(),
                occurredAt);
        String json = eventSerializer.serialize(payload);
        outboxRepository.save(OutboxMessage.create(PAYMENT_AGGREGATE, payment.id().toString(), eventType, json));
    }
}
