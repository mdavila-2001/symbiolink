package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.UUID;

public record SimulateMockOutcomeCommand(
        UUID paymentId,
        UUID accountId,
        MockOutcomeType outcome,
        String failureReason) {}
