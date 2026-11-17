package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.Objects;
import java.util.UUID;

public record RequestRefundCommand(UUID paymentId, UUID accountId) {

    public RequestRefundCommand {
        Objects.requireNonNull(paymentId, "paymentId must not be null");
        Objects.requireNonNull(accountId, "accountId must not be null");
    }
}
