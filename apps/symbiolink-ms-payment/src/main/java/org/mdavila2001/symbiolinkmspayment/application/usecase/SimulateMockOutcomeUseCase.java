package org.mdavila2001.symbiolinkmspayment.application.usecase;

import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.SimulateMockOutcomeCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Authenticated simulation endpoint backing /dashboard/payments/mock-checkout (anti-IDOR by (id, accountId)).
 */
public class SimulateMockOutcomeUseCase {

    private static final String MOCK_PAYMENT_PREFIX = "mock_pay_";

    private final PaymentRepository paymentRepository;
    private final PaymentOutcomeRecorder outcomeRecorder;

    public SimulateMockOutcomeUseCase(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder) {
        this.paymentRepository = paymentRepository;
        this.outcomeRecorder = outcomeRecorder;
    }

    @Transactional
    public PaymentStatusResult execute(SimulateMockOutcomeCommand command) {
        Payment payment = paymentRepository.findByIdAndAccountId(command.paymentId(), command.accountId())
                .orElseThrow(() -> new PaymentNotFoundException(command.paymentId().toString()));

        applyOutcome(payment, command);
        Payment saved = paymentRepository.save(payment);
        return toStatusResult(saved);
    }

    private void applyOutcome(Payment payment, SimulateMockOutcomeCommand command) {
        switch (command.outcome()) {
            case SUCCEEDED -> outcomeRecorder.recordSucceeded(payment, MOCK_PAYMENT_PREFIX + payment.id());
            case FAILED -> outcomeRecorder.recordFailed(payment, command.failureReason());
            case CANCELED -> payment.markCanceled();
        }
    }

    private static PaymentStatusResult toStatusResult(Payment payment) {
        return new PaymentStatusResult(
                payment.id(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.money().currency(),
                payment.status(),
                payment.paidAt(),
                payment.createdAt());
    }
}
