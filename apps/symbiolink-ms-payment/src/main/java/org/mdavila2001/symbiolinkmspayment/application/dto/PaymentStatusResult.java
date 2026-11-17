package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record PaymentStatusResult(
        UUID paymentId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        long amountMinor,
        Long refundedAmountMinor,
        String currency,
        PaymentStatus status,
        Instant paidAt,
        Instant createdAt) {

    public PaymentStatusResult(
            UUID paymentId,
            PlanCode planCode,
            BillingPeriod billingPeriod,
            long amountMinor,
            String currency,
            PaymentStatus status,
            Instant paidAt,
            Instant createdAt) {
        this(paymentId, planCode, billingPeriod, amountMinor, null, currency, status, paidAt, createdAt);
    }

    public static PaymentStatusResult from(Payment payment) {
        return new PaymentStatusResult(
                payment.id(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.refundedAmountMinor(),
                payment.money().currency(),
                payment.status(),
                payment.paidAt(),
                payment.createdAt());
    }
}
