package org.mdavila2001.symbiolinkmspayment.domain.model;

public enum BillingPeriod {
    MONTHLY,
    ANNUAL;

    public Money calculatePrice(PlanCode planCode) {
        return switch (planCode) {
            case PRO -> this == MONTHLY ? Money.ofUsd(999L) : Money.ofUsd(9900L);
            case ENTERPRISE -> this == MONTHLY ? Money.ofUsd(2999L) : Money.ofUsd(29900L);
        };
    }
}

