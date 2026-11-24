package org.mdavila2001.symbiolinkmspayment.application.usecase;

import org.mdavila2001.symbiolinkmspayment.application.dto.HandleGatewayWebhookCommand;
import org.mdavila2001.symbiolinkmspayment.application.port.PaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidWebhookSignatureException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.springframework.transaction.annotation.Transactional;

public class HandleGatewayWebhookUseCase {

    private static final String EVENT_CHECKOUT_COMPLETED = "checkout.session.completed";
    private static final String EVENT_INTENT_SUCCEEDED = "payment_intent.succeeded";
    private static final String EVENT_INTENT_FAILED = "payment_intent.payment_failed";

    private final PaymentRepository paymentRepository;
    private final WebhookEventRepository webhookEventRepository;
    private final PaymentGateway paymentGateway;
    private final PaymentOutcomeRecorder outcomeRecorder;

    public HandleGatewayWebhookUseCase(
            PaymentRepository paymentRepository,
            WebhookEventRepository webhookEventRepository,
            OutboxRepository outboxRepository,
            PaymentGateway paymentGateway) {
        this(
                paymentRepository,
                webhookEventRepository,
                paymentGateway,
                new PaymentOutcomeRecorder(outboxRepository, defaultSerializer()));
    }

    public HandleGatewayWebhookUseCase(
            PaymentRepository paymentRepository,
            WebhookEventRepository webhookEventRepository,
            PaymentGateway paymentGateway,
            PaymentOutcomeRecorder outcomeRecorder) {
        this.paymentRepository = paymentRepository;
        this.webhookEventRepository = webhookEventRepository;
        this.paymentGateway = paymentGateway;
        this.outcomeRecorder = outcomeRecorder;
    }

    /**
     * One transaction: the payment change, its outbox event and the "processed" mark commit together or not at
     * all, so a crash can never leave a paid payment without its event. The event is registered idempotently and
     * only a PROCESSED event is skipped: if an earlier delivery failed after registering, the retry still runs.
     */
    @Transactional
    public void execute(HandleGatewayWebhookCommand command) {
        validateSignature(command);

        webhookEventRepository.registerEvent(
                command.provider(),
                command.eventId(),
                command.eventType(),
                command.rawPayload());
        if (webhookEventRepository.isProcessed(command.provider(), command.eventId())) {
            return;
        }

        Payment payment = paymentRepository.findByProviderSessionId(command.provider(), command.sessionId())
                .orElseThrow(() -> new PaymentNotFoundException("session:" + command.sessionId()));

        processEvent(payment, command);

        paymentRepository.save(payment);
        webhookEventRepository.markProcessed(command.provider(), command.eventId());
    }

    private void validateSignature(HandleGatewayWebhookCommand command) {
        if (!paymentGateway.verifyWebhookSignature(command.rawPayload(), command.signatureHeader())) {
            throw new InvalidWebhookSignatureException("Invalid gateway signature for provider: " + command.provider());
        }
    }

    private void processEvent(Payment payment, HandleGatewayWebhookCommand command) {
        if (EVENT_CHECKOUT_COMPLETED.equalsIgnoreCase(command.eventType())
                || EVENT_INTENT_SUCCEEDED.equalsIgnoreCase(command.eventType())) {
            outcomeRecorder.recordSucceeded(payment, command.paymentId());
        } else if (EVENT_INTENT_FAILED.equalsIgnoreCase(command.eventType())) {
            outcomeRecorder.recordFailed(payment, command.failureReason());
        }
    }

    private static PaymentEventSerializer defaultSerializer() {
        return payload -> "{\"eventId\":\"" + payload.eventId()
                + "\",\"eventType\":\"" + payload.eventType()
                + "\",\"paymentId\":\"" + payload.paymentId()
                + "\",\"accountId\":\"" + payload.accountId()
                + "\",\"planCode\":\"" + payload.planCode()
                + "\",\"billingPeriod\":\"" + payload.billingPeriod()
                + "\",\"amountMinor\":" + payload.amountMinor()
                + ",\"currency\":\"" + payload.currency()
                + "\",\"status\":\"" + payload.status()
                + "\",\"occurredAt\":\"" + payload.occurredAt() + "\"}";
    }
}

