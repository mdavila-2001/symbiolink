package org.mdavila2001.symbiolinkmspayment.domain.state;

import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;

public class PendingState implements PaymentState {

    @Override
    public PaymentStatus status() {
        return PaymentStatus.PENDING;
    }

    @Override
    public void markSucceeded(Payment payment) {
        payment.transitionTo(new SucceededState());
    }

    @Override
    public void markFailed(Payment payment, String reason) {
        payment.transitionTo(new FailedState(reason));
    }

    @Override
    public void markCanceled(Payment payment) {
        payment.transitionTo(new CanceledState());
    }

    @Override
    public void markExpired(Payment payment) {
        payment.transitionTo(new ExpiredState());
    }

    @Override
    public void markRefunded(Payment payment) {
        throw new InvalidPaymentStateException(status(), "markRefunded");
    }
}

