package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record CreateCheckoutSessionResult(
        UUID paymentId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        long amountMinor,
        String currency,
        PaymentStatus status,
        String checkoutUrl,
        String providerSessionId) {}

