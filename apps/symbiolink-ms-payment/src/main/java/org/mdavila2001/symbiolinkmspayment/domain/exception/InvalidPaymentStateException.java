package org.mdavila2001.symbiolinkmspayment.domain.exception;

import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;

public class InvalidPaymentStateException extends RuntimeException {

    public InvalidPaymentStateException(PaymentStatus current, String operation) {
        super("Cannot execute '" + operation + "' when payment is in state: " + current);
    }
}

