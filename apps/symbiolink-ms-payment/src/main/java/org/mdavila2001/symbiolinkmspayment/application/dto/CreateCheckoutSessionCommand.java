package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record CreateCheckoutSessionCommand(
        UUID accountId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        String idempotencyKey) {}

