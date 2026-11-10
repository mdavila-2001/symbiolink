package org.mdavila2001.symbiolinkmspayment.domain.exception;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public class DuplicatePendingPaymentException extends RuntimeException {

    public DuplicatePendingPaymentException(UUID accountId, PlanCode planCode) {
        super("An active PENDING checkout already exists for account " + accountId + " and plan " + planCode);
    }
}

