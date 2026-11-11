package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record CreateCheckoutSessionRequest(
        @NotNull(message = "planCode is required (PRO, ENTERPRISE)")
        PlanCode planCode,

        @NotNull(message = "billingPeriod is required (MONTHLY, ANNUAL)")
        BillingPeriod billingPeriod,

        @NotBlank(message = "idempotencyKey is required")
        String idempotencyKey) {}

