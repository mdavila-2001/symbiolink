package org.mdavila2001.symbiolinkmspayment.infrastructure.config;

import java.time.Clock;
import java.time.Duration;
import org.mdavila2001.symbiolinkmspayment.application.port.EventPublisher;
import org.mdavila2001.symbiolinkmspayment.application.port.PaymentEventSerializer;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ExpirePendingPaymentsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.GetPaymentUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListBlockedCardsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListPaymentErrorLogsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.PaymentOutcomeRecorder;
import org.mdavila2001.symbiolinkmspayment.application.usecase.PublishOutboxMessagesUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.RequestRefundUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.SimulateMockOutcomeUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.SimulatedOutcomeTransactionService;
import org.mdavila2001.symbiolinkmspayment.application.usecase.UnblockCardUseCase;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.mdavila2001.symbiolinkmspayment.application.usecase.CreateCheckoutSessionUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.HandleGatewayWebhookUseCase;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.CardFingerprintHasher;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.HmacCardFingerprintHasher;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.MockPaymentGatewayAdapter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableScheduling
public class PaymentBeanConfig {

    @Bean
    @ConditionalOnProperty(name = "payment.gateway.provider", havingValue = "mock")
    public PaymentGateway paymentGateway(
            @Value("${payment.mock.checkout-base-url:http://localhost:4200/dashboard/payments/mock-checkout}") String checkoutUrl,
            @Value("${payment.webhook.secret:mock-webhook-secret-32-bytes-minimum}") String webhookSecret) {
        return new MockPaymentGatewayAdapter(checkoutUrl, webhookSecret);
    }

    @Bean
    public CreateCheckoutSessionUseCase createCheckoutSessionUseCase(
            PaymentRepository paymentRepository,
            PaymentGateway paymentGateway,
            @Value("${payment.gateway.provider}") String defaultProvider) {
        return new CreateCheckoutSessionUseCase(paymentRepository, paymentGateway, defaultProvider);
    }

    @Bean
    public PaymentOutcomeRecorder paymentOutcomeRecorder(
            OutboxRepository outboxRepository,
            PaymentEventSerializer eventSerializer,
            Clock clock) {
        return new PaymentOutcomeRecorder(outboxRepository, eventSerializer, clock);
    }

    @Bean
    public HandleGatewayWebhookUseCase handleGatewayWebhookUseCase(
            PaymentRepository paymentRepository,
            WebhookEventRepository webhookEventRepository,
            PaymentGateway paymentGateway,
            PaymentOutcomeRecorder outcomeRecorder) {
        return new HandleGatewayWebhookUseCase(
                paymentRepository, webhookEventRepository, paymentGateway, outcomeRecorder);
    }

    @Bean
    public CardFingerprintHasher cardFingerprintHasher(
            @Value("${payment.card.fingerprint-secret:change-me-min32-card-fingerprint-key}") String secret) {
        return new HmacCardFingerprintHasher(secret);
    }

    @Bean
    @ConditionalOnProperty(name = "payment.gateway.provider", havingValue = "mock")
    public SimulatedOutcomeTransactionService simulatedOutcomeTransactionService(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            BlockedCardRepository blockedCardRepository,
            PaymentErrorLogRepository errorLogRepository,
            Clock clock) {
        return new SimulatedOutcomeTransactionService(
                paymentRepository, outcomeRecorder, blockedCardRepository, errorLogRepository, clock);
    }

    @Bean
    @ConditionalOnProperty(name = "payment.gateway.provider", havingValue = "mock")
    public SimulateMockOutcomeUseCase simulateMockOutcomeUseCase(
            SimulatedOutcomeTransactionService transactionService,
            CardFingerprintHasher cardFingerprintHasher) {
        return new SimulateMockOutcomeUseCase(transactionService, cardFingerprintHasher);
    }

    @Bean
    public ListBlockedCardsUseCase listBlockedCardsUseCase(BlockedCardRepository blockedCardRepository) {
        return new ListBlockedCardsUseCase(blockedCardRepository);
    }

    @Bean
    public ListPaymentErrorLogsUseCase listPaymentErrorLogsUseCase(PaymentErrorLogRepository errorLogRepository) {
        return new ListPaymentErrorLogsUseCase(errorLogRepository);
    }

    @Bean
    public UnblockCardUseCase unblockCardUseCase(BlockedCardRepository blockedCardRepository, Clock clock) {
        return new UnblockCardUseCase(blockedCardRepository, clock);
    }

    @Bean
    public GetPaymentUseCase getPaymentUseCase(PaymentRepository paymentRepository) {
        return new GetPaymentUseCase(paymentRepository);
    }

    @Bean
    public RequestRefundUseCase requestRefundUseCase(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            Clock clock,
            @Value("${payment.refund.full-window-hours:48}") long fullWindowHours) {
        return new RequestRefundUseCase(
                paymentRepository, outcomeRecorder, Duration.ofHours(fullWindowHours), clock);
    }

    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    public ExpirePendingPaymentsUseCase expirePendingPaymentsUseCase(
            PaymentRepository paymentRepository,
            Clock clock,
            @Value("${payment.pending-ttl.minutes:30}") long pendingTtlMinutes) {
        return new ExpirePendingPaymentsUseCase(paymentRepository, Duration.ofMinutes(pendingTtlMinutes), clock);
    }

    @Bean
    public PublishOutboxMessagesUseCase publishOutboxMessagesUseCase(
            OutboxRepository outboxRepository,
            EventPublisher eventPublisher,
            Clock clock,
            @Value("${outbox.relay.batch-size:50}") int batchSize) {
        return new PublishOutboxMessagesUseCase(outboxRepository, eventPublisher, batchSize, clock);
    }
}
