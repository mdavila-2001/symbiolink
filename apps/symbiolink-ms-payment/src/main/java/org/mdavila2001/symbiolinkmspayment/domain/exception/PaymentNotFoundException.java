package org.mdavila2001.symbiolinkmspayment.domain.exception;

import java.util.UUID;

public class PaymentNotFoundException extends RuntimeException {

    public PaymentNotFoundException(UUID id) {
        super("Payment not found with id: " + id);
    }

    public PaymentNotFoundException(String identifier) {
        super("Payment not found for identifier: " + identifier);
    }
}

