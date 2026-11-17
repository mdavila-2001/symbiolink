package org.mdavila2001.symbiolinkmspayment.support;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Money;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.state.PendingState;
import org.mdavila2001.symbiolinkmspayment.domain.state.SucceededState;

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

    /** A SUCCEEDED payment paid at a chosen instant, to test refund windows deterministically. */
    public static Payment succeededPaidAt(UUID accountId, String idempotencyKey, Instant paidAt) {
        return succeededWithAmountPaidAt(accountId, idempotencyKey, 999L, paidAt);
    }

    public static Payment succeededWithAmountPaidAt(
            UUID accountId, String idempotencyKey, long amountMinor, Instant paidAt) {
        return new Payment(
                UUID.randomUUID(),
                accountId,
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                Money.ofUsd(amountMinor),
                null,
                new SucceededState(),
                "mock",
                "sess_" + idempotencyKey,
                "pi_" + idempotencyKey,
                null,
                idempotencyKey,
                null,
                1L,
                paidAt,
                paidAt,
                paidAt);
    }
}
