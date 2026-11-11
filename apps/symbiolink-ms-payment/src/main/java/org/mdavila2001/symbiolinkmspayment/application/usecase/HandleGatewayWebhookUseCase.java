package org.mdavila2001.symbiolinkmspayment.application.usecase;

import org.mdavila2001.symbiolinkmspayment.application.dto.HandleGatewayWebhookCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidWebhookSignatureException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.springframework.transaction.annotation.Transactional;

public class HandleGatewayWebhookUseCase {

    private final PaymentRepository paymentRepository;
    private final WebhookEventRepository webhookEventRepository;
    private final OutboxRepository outboxRepository;
    private final PaymentGateway paymentGateway;

    public HandleGatewayWebhookUseCase(
            PaymentRepository paymentRepository,
            WebhookEventRepository webhookEventRepository,
            OutboxRepository outboxRepository,
            PaymentGateway paymentGateway) {
        this.paymentRepository = paymentRepository;
        this.webhookEventRepository = webhookEventRepository;
        this.outboxRepository = outboxRepository;
        this.paymentGateway = paymentGateway;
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
        if ("checkout.session.completed".equalsIgnoreCase(command.eventType())
                || "payment_intent.succeeded".equalsIgnoreCase(command.eventType())) {
            payment.markSucceeded(command.paymentId());
            String payload = buildOutboxPayload(payment, "payment.succeeded");
            outboxRepository.save(OutboxMessage.create("Payment", payment.id().toString(), "payment.succeeded", payload));
        } else if ("payment_intent.payment_failed".equalsIgnoreCase(command.eventType())) {
            payment.markFailed(command.failureReason() != null ? command.failureReason() : "CARD_DECLINED");
            String payload = buildOutboxPayload(payment, "payment.failed");
            outboxRepository.save(OutboxMessage.create("Payment", payment.id().toString(), "payment.failed", payload));
        }
    }

    private String buildOutboxPayload(Payment payment, String eventName) {
        return "{\"eventId\":\"" + java.util.UUID.randomUUID()
                + "\",\"eventType\":\"" + eventName
                + "\",\"paymentId\":\"" + payment.id()
                + "\",\"accountId\":\"" + payment.accountId()
                + "\",\"planCode\":\"" + payment.planCode()
                + "\",\"billingPeriod\":\"" + payment.billingPeriod()
                + "\",\"amountMinor\":" + payment.money().amountMinor()
                + ",\"currency\":\"" + payment.money().currency()
                + "\",\"status\":\"" + payment.status() + "\"}";
    }
}

