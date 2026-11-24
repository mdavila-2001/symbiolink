package org.mdavila2001.symbiolinkmspayment.domain.state;

import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;

public class SucceededState implements PaymentState {

    @Override
    public PaymentStatus status() {
        return PaymentStatus.SUCCEEDED;
    }

    @Override
    public void markSucceeded(Payment payment) {
        // idempotent
    }

    @Override
    public void markFailed(Payment payment, String reason) {
        throw new InvalidPaymentStateException(status(), "markFailed");
    }

    @Override
    public void markCanceled(Payment payment) {
        throw new InvalidPaymentStateException(status(), "markCanceled");
    }

    @Override
    public void markExpired(Payment payment) {
        throw new InvalidPaymentStateException(status(), "markExpired");
    }

    @Override
    public void markRefunded(Payment payment) {
        payment.transitionTo(new RefundedState());
    }
}

