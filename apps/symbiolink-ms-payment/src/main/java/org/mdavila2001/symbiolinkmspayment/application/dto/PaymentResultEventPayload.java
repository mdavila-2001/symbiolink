package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public record PaymentResultEventPayload(
        UUID eventId,
        String eventType,
        UUID paymentId,
        UUID accountId,
        PlanCode planCode,
        BillingPeriod billingPeriod,
        long amountMinor,
        String currency,
        PaymentStatus status) {}
