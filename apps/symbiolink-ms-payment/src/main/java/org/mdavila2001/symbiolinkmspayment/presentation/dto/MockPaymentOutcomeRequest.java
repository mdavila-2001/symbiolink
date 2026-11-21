package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import jakarta.validation.constraints.NotNull;
import org.mdavila2001.symbiolinkmspayment.application.dto.MockOutcomeType;

public record MockPaymentOutcomeRequest(
        @NotNull(message = "outcome is required (SUCCEEDED, FAILED, CANCELED)")
        MockOutcomeType outcome,
        String failureReason,
        String cardHolderName,
        String cardNumber,
        String expiryMonth,
        String expiryYear,
        String cvv) {

    public MockPaymentOutcomeRequest(MockOutcomeType outcome, String failureReason) {
        this(outcome, failureReason, null, null, null, null, null);
    }
}
