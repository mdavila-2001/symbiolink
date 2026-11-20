package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.state.FailedState;
import org.mdavila2001.symbiolinkmspayment.domain.state.PaymentState;
import org.mdavila2001.symbiolinkmspayment.domain.state.PendingState;
import org.mdavila2001.symbiolinkmspayment.domain.state.SucceededState;

public class Payment {

    public static final long BILLING_CYCLE_DAYS = 30L;
    public static final long ANNUAL_CYCLE_DAYS = 365L;

    private final UUID id;
    private final UUID accountId;
    private final PlanCode planCode;
    private final BillingPeriod billingPeriod;
    private final Money money;
    private Long refundedAmountMinor;
    private PaymentState state;
    private final String provider;
    private String providerSessionId;
    private String providerPaymentId;
    private String checkoutUrl;
    private final String idempotencyKey;
    private String failureCode;
    private long version;
    private Instant paidAt;
    private final Instant createdAt;
    private Instant updatedAt;

    public Payment(
            UUID id,
            UUID accountId,
            PlanCode planCode,
            BillingPeriod billingPeriod,
            Money money,
            PaymentState state,
            String provider,
            String providerSessionId,
            String providerPaymentId,
            String checkoutUrl,
            String idempotencyKey,
            String failureCode,
            long version,
            Instant paidAt,
            Instant createdAt,
            Instant updatedAt) {
        this(
                id,
                accountId,
                planCode,
                billingPeriod,
                money,
                null,
                state,
                provider,
                providerSessionId,
                providerPaymentId,
                checkoutUrl,
                idempotencyKey,
                failureCode,
                version,
                paidAt,
                createdAt,
                updatedAt);
    }

    public Payment(
            UUID id,
            UUID accountId,
            PlanCode planCode,
            BillingPeriod billingPeriod,
            Money money,
            Long refundedAmountMinor,
            PaymentState state,
            String provider,
            String providerSessionId,
            String providerPaymentId,
            String checkoutUrl,
            String idempotencyKey,
            String failureCode,
            long version,
            Instant paidAt,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.accountId = Objects.requireNonNull(accountId, "accountId must not be null");
        this.planCode = Objects.requireNonNull(planCode, "planCode must not be null");
        this.billingPeriod = Objects.requireNonNull(billingPeriod, "billingPeriod must not be null");
        this.money = Objects.requireNonNull(money, "money must not be null");
        this.refundedAmountMinor = refundedAmountMinor;
        this.state = Objects.requireNonNull(state, "state must not be null");
        this.provider = Objects.requireNonNull(provider, "provider must not be null");
        this.providerSessionId = providerSessionId;
        this.providerPaymentId = providerPaymentId;
        this.checkoutUrl = checkoutUrl;
        this.idempotencyKey = Objects.requireNonNull(idempotencyKey, "idempotencyKey must not be null");
        this.failureCode = failureCode;
        this.version = version;
        this.paidAt = paidAt;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
    }

    public static Payment create(
            UUID accountId,
            PlanCode planCode,
            BillingPeriod billingPeriod,
            String provider,
            String idempotencyKey) {
        Instant now = Instant.now();
        Money price = billingPeriod.calculatePrice(planCode);
        return new Payment(
                UUID.randomUUID(),
                accountId,
                planCode,
                billingPeriod,
                price,
                new PendingState(),
                provider,
                null,
                null,
                null,
                idempotencyKey,
                null,
                0L,
                null,
                now,
                now);
    }

    public void attachCheckoutSession(String sessionId, String checkoutUrl) {
        this.providerSessionId = sessionId;
        this.checkoutUrl = checkoutUrl;
        this.updatedAt = Instant.now();
    }

    public void transitionTo(PaymentState newState) {
        this.state = Objects.requireNonNull(newState, "newState must not be null");
        this.updatedAt = Instant.now();
        if (newState instanceof SucceededState && this.paidAt == null) {
            this.paidAt = this.updatedAt;
        } else if (newState instanceof FailedState failedState) {
            this.failureCode = failedState.reason();
        }
    }

    /** Idempotent: a repeated confirmation keeps the original provider payment id. */
    public void markSucceeded(String providerPaymentId) {
        if (status() == PaymentStatus.SUCCEEDED) {
            return;
        }
        this.state.markSucceeded(this);
        this.providerPaymentId = providerPaymentId;
    }

    public void markFailed(String reason) {
        this.state.markFailed(this, reason);
    }

    public void markCanceled() {
        this.state.markCanceled(this);
    }

    public void markExpired() {
        this.state.markExpired(this);
    }

    public void markRefunded() {
        this.state.markRefunded(this);
        if (this.refundedAmountMinor == null) {
            this.refundedAmountMinor = this.money.amountMinor();
        }
    }

    public Money calculateRefund(Instant now, Duration fullRefundWindow) {
        Objects.requireNonNull(now, "now must not be null");
        Objects.requireNonNull(fullRefundWindow, "fullRefundWindow must not be null");
        if (status() != PaymentStatus.SUCCEEDED || this.paidAt == null) {
            throw new InvalidPaymentStateException(status(), "requestRefund");
        }
        Duration elapsed = Duration.between(this.paidAt, now);
        if (elapsed.isNegative()) {
            throw new InvalidPaymentStateException(status(), "requestRefund");
        }
        if (elapsed.compareTo(fullRefundWindow) <= 0) {
            return this.money;
        }
        return calculateProratedRefund(elapsed.toDays());
    }

    private Money calculateProratedRefund(long usedDays) {
        long cycleDays = this.billingPeriod == BillingPeriod.ANNUAL ? ANNUAL_CYCLE_DAYS : BILLING_CYCLE_DAYS;
        if (usedDays >= cycleDays) {
            throw new InvalidPaymentStateException(status(), "requestRefund");
        }
        long remainingDays = cycleDays - usedDays;
        long amount = this.money.amountMinor();
        long refundedMinor = (amount / cycleDays) * remainingDays
                + ((amount % cycleDays) * remainingDays) / cycleDays;
        if (refundedMinor <= 0) {
            throw new InvalidPaymentStateException(status(), "requestRefund");
        }
        return new Money(refundedMinor, this.money.currency());
    }

    public void refund(Instant now, Duration fullRefundWindow) {
        Money refundMoney = calculateRefund(now, fullRefundWindow);
        this.state.markRefunded(this);
        this.refundedAmountMinor = refundMoney.amountMinor();
        this.updatedAt = now;
    }

    public boolean isOwnedBy(UUID accountId) {
        return this.accountId.equals(accountId);
    }

    public UUID id() { return id; }
    public UUID accountId() { return accountId; }
    public PlanCode planCode() { return planCode; }
    public BillingPeriod billingPeriod() { return billingPeriod; }
    public Money money() { return money; }
    public Long refundedAmountMinor() { return refundedAmountMinor; }
    public PaymentStatus status() { return state.status(); }
    public PaymentState state() { return state; }
    public String provider() { return provider; }
    public String providerSessionId() { return providerSessionId; }
    public String providerPaymentId() { return providerPaymentId; }
    public String checkoutUrl() { return checkoutUrl; }
    public String idempotencyKey() { return idempotencyKey; }
    public String failureCode() { return failureCode; }
    public long version() { return version; }
    public Instant paidAt() { return paidAt; }
    public Instant createdAt() { return createdAt; }
    public Instant updatedAt() { return updatedAt; }
}

