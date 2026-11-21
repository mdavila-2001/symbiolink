package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.UUID;

public record SimulateMockOutcomeCommand(
        UUID paymentId,
        UUID accountId,
        MockOutcomeType outcome,
        String failureReason,
        String cardHolderName,
        String cardNumber,
        String expiryMonth,
        String expiryYear,
        String cvv) {

    public SimulateMockOutcomeCommand(
            UUID paymentId,
            UUID accountId,
            MockOutcomeType outcome,
            String failureReason) {
        this(paymentId, accountId, outcome, failureReason, null, null, null, null, null);
    }

    public boolean hasCardPayload() {
        return isPresent(cardHolderName)
                || isPresent(cardNumber)
                || isPresent(expiryMonth)
                || isPresent(expiryYear)
                || isPresent(cvv);
    }

    private static boolean isPresent(String value) {
        return value != null && !value.isBlank();
    }
}
