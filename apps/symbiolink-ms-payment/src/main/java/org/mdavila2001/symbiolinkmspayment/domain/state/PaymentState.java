package org.mdavila2001.symbiolinkmspayment.domain.state;

import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;

public interface PaymentState {

    PaymentStatus status();

    void markSucceeded(Payment payment);

    void markFailed(Payment payment, String reason);

    void markCanceled(Payment payment);

    void markExpired(Payment payment);

    void markRefunded(Payment payment);
}

