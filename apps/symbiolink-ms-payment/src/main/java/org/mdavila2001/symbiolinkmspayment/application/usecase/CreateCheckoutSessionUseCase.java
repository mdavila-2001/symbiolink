package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionCommand;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.DuplicatePendingPaymentException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;

public class CreateCheckoutSessionUseCase {

    private final PaymentRepository paymentRepository;
    private final PaymentGateway paymentGateway;
    private final String defaultProvider;

    public CreateCheckoutSessionUseCase(
            PaymentRepository paymentRepository,
            PaymentGateway paymentGateway,
            String defaultProvider) {
        this.paymentRepository = paymentRepository;
        this.paymentGateway = paymentGateway;
        this.defaultProvider = defaultProvider;
    }

    public CreateCheckoutSessionResult execute(CreateCheckoutSessionCommand command) {
        Optional<Payment> existing = paymentRepository.findByAccountIdAndIdempotencyKey(
                command.accountId(), command.idempotencyKey());
        if (existing.isPresent()) {
            return toResult(existing.get());
        }

        validateNoPendingPayment(command);

        Payment payment = Payment.create(
                command.accountId(),
                command.planCode(),
                command.billingPeriod(),
                defaultProvider,
                command.idempotencyKey());

        PaymentGateway.CheckoutSessionResult session = paymentGateway.createCheckoutSession(payment);
        payment.attachCheckoutSession(session.sessionId(), session.checkoutUrl());

        Payment saved = paymentRepository.save(payment);
        return toResult(saved);
    }

    private void validateNoPendingPayment(CreateCheckoutSessionCommand cmd) {
        paymentRepository.findPendingByAccountAndPlan(cmd.accountId(), cmd.planCode())
                .ifPresent(p -> {
                    throw new DuplicatePendingPaymentException(cmd.accountId(), cmd.planCode());
                });
    }

    private CreateCheckoutSessionResult toResult(Payment payment) {
        return new CreateCheckoutSessionResult(
                payment.id(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.money().currency(),
                payment.status(),
                payment.checkoutUrl(),
                payment.providerSessionId());
    }
}

