package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import jakarta.validation.constraints.NotNull;
import org.mdavila2001.symbiolinkmspayment.application.dto.MockOutcomeType;

public record MockPaymentOutcomeRequest(
        @NotNull(message = "outcome is required (SUCCEEDED, FAILED, CANCELED)")
        MockOutcomeType outcome,
        String failureReason) {}
