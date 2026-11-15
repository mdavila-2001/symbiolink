package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentResultEventPayload;
import org.mdavila2001.symbiolinkmspayment.application.port.PaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;

/**
 * Shared transition and outbox emission helper for payment outcomes (webhooks and mock simulation).
 */
public class PaymentOutcomeRecorder {

    public static final String EVENT_SUCCEEDED = "payment.succeeded";
    public static final String EVENT_FAILED = "payment.failed";
    private static final String PAYMENT_AGGREGATE = "Payment";
    private static final String DEFAULT_FAILURE_REASON = "CARD_DECLINED";

    private final OutboxRepository outboxRepository;
    private final PaymentEventSerializer eventSerializer;

    public PaymentOutcomeRecorder(
            OutboxRepository outboxRepository,
            PaymentEventSerializer eventSerializer) {
        this.outboxRepository = outboxRepository;
        this.eventSerializer = eventSerializer;
    }

    public void recordSucceeded(Payment payment, String providerPaymentId) {
        payment.markSucceeded(providerPaymentId);
        saveOutboxEvent(payment, EVENT_SUCCEEDED);
    }

    public void recordFailed(Payment payment, String failureReason) {
        String reason = (failureReason != null && !failureReason.isBlank())
                ? failureReason
                : DEFAULT_FAILURE_REASON;
        payment.markFailed(reason);
        saveOutboxEvent(payment, EVENT_FAILED);
    }

    private void saveOutboxEvent(Payment payment, String eventType) {
        PaymentResultEventPayload payload = new PaymentResultEventPayload(
                UUID.randomUUID(),
                eventType,
                payment.id(),
                payment.accountId(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.money().currency(),
                payment.status());
        String json = eventSerializer.serialize(payload);
        outboxRepository.save(OutboxMessage.create(PAYMENT_AGGREGATE, payment.id().toString(), eventType, json));
    }
}
