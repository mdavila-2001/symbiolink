package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record PaymentStatusResult(
        UUID paymentId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        long amountMinor,
        String currency,
        PaymentStatus status,
        Instant paidAt,
        Instant createdAt) {}
