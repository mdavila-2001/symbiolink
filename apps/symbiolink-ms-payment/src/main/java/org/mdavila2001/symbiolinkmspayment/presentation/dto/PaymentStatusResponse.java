package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record PaymentStatusResponse(
        UUID paymentId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        long amountMinor,
        Long refundedAmountMinor,
        String currency,
        PaymentStatus status,
        Instant paidAt,
        Instant createdAt) {

    public static PaymentStatusResponse from(PaymentStatusResult result) {
        return new PaymentStatusResponse(
                result.paymentId(),
                result.planCode(),
                result.billingPeriod(),
                result.amountMinor(),
                result.refundedAmountMinor(),
                result.currency(),
                result.status(),
                result.paidAt(),
                result.createdAt());
    }
}
