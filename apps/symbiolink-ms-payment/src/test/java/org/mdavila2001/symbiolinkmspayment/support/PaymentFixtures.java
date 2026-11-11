package org.mdavila2001.symbiolinkmspayment.support;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Money;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.state.PendingState;

public final class PaymentFixtures {

    private PaymentFixtures() {}

    public static Payment pending(UUID accountId, String idempotencyKey) {
        return Payment.create(accountId, PlanCode.PRO, BillingPeriod.MONTHLY, "mock", idempotencyKey);
    }

    /** A PENDING payment created at a chosen instant, to test expiry without waiting. */
    public static Payment pendingCreatedAt(UUID accountId, String idempotencyKey, Instant createdAt) {
        return new Payment(
                UUID.randomUUID(), accountId, PlanCode.PRO, BillingPeriod.MONTHLY, Money.ofUsd(999L),
                new PendingState(), "mock", null, null, null, idempotencyKey, null, 0L, null, createdAt, createdAt);
    }
}
