package org.mdavila2001.symbiolinkmspayment.domain.state;

import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;

public class FailedState implements PaymentState {

    private final String reason;

    public FailedState(String reason) {
        this.reason = reason;
    }

    public String reason() {
        return reason;
    }

    @Override
    public PaymentStatus status() {
        return PaymentStatus.FAILED;
    }

    @Override
    public void markSucceeded(Payment payment) {
        throw new InvalidPaymentStateException(status(), "markSucceeded");
    }

    @Override
    public void markFailed(Payment payment, String reason) {
        // idempotent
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
        throw new InvalidPaymentStateException(status(), "markRefunded");
    }
}

