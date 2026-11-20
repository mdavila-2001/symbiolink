package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record CreateCheckoutSessionRequest(
        @NotNull(message = "planCode is required (PRO, ENTERPRISE)")
        PlanCode planCode,

        @NotNull(message = "billingPeriod is required (MONTHLY)")
        BillingPeriod billingPeriod,

        @NotBlank(message = "idempotencyKey is required")
        String idempotencyKey) {

    /**
     * Only monthly subscriptions are sold: ms-plan grants one calendar month per payment, so an ANNUAL
     * checkout would charge a year and deliver a month. ANNUAL stays in the domain for historic rows.
     */
    @AssertTrue(message = "only MONTHLY billing is offered")
    public boolean isMonthlyBilling() {
        return billingPeriod == null || billingPeriod == BillingPeriod.MONTHLY;
    }
}
