package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.mapper;

import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Money;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.state.CanceledState;
import org.mdavila2001.symbiolinkmspayment.domain.state.ExpiredState;
import org.mdavila2001.symbiolinkmspayment.domain.state.FailedState;
import org.mdavila2001.symbiolinkmspayment.domain.state.PaymentState;
import org.mdavila2001.symbiolinkmspayment.domain.state.PendingState;
import org.mdavila2001.symbiolinkmspayment.domain.state.RefundedState;
import org.mdavila2001.symbiolinkmspayment.domain.state.SucceededState;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentJpaEntity;

public final class PaymentMapper {

    private PaymentMapper() {}

    public static PaymentJpaEntity toEntity(Payment domain) {
        PaymentJpaEntity entity = new PaymentJpaEntity();
        entity.setId(domain.id());
        entity.setAccountId(domain.accountId());
        entity.setPlanCode(domain.planCode().name());
        entity.setAmountMinor(domain.money().amountMinor());
        entity.setRefundedAmountMinor(domain.refundedAmountMinor());
        entity.setCurrency(domain.money().currency());
        entity.setBillingPeriod(domain.billingPeriod().name());
        entity.setStatus(domain.status().name());
        entity.setProvider(domain.provider());
        entity.setProviderSessionId(domain.providerSessionId());
        entity.setProviderPaymentId(domain.providerPaymentId());
        entity.setCheckoutUrl(domain.checkoutUrl());
        entity.setIdempotencyKey(domain.idempotencyKey());
        entity.setFailureCode(domain.failureCode());
        entity.setVersion(domain.version());
        entity.setPaidAt(domain.paidAt());
        entity.setCreatedAt(domain.createdAt());
        entity.setUpdatedAt(domain.updatedAt());
        return entity;
    }

    public static Payment toDomain(PaymentJpaEntity entity) {
        PlanCode plan = PlanCode.valueOf(entity.getPlanCode());
        Money money = new Money(entity.getAmountMinor(), entity.getCurrency());
        BillingPeriod period = BillingPeriod.valueOf(entity.getBillingPeriod());
        PaymentState state = toState(entity.getStatus(), entity.getFailureCode());

        return new Payment(
                entity.getId(),
                entity.getAccountId(),
                plan,
                period,
                money,
                entity.getRefundedAmountMinor(),
                state,
                entity.getProvider(),
                entity.getProviderSessionId(),
                entity.getProviderPaymentId(),
                entity.getCheckoutUrl(),
                entity.getIdempotencyKey(),
                entity.getFailureCode(),
                entity.getVersion() != null ? entity.getVersion() : 0L,
                entity.getPaidAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }

    private static PaymentState toState(String status, String failureReason) {
        return switch (status) {
            case "PENDING" -> new PendingState();
            case "SUCCEEDED" -> new SucceededState();
            case "FAILED" -> new FailedState(failureReason != null ? failureReason : "UNKNOWN");
            case "CANCELED" -> new CanceledState();
            case "EXPIRED" -> new ExpiredState();
            case "REFUNDED" -> new RefundedState();
            default -> throw new IllegalArgumentException("Unknown status in database: " + status);
        };
    }
}

