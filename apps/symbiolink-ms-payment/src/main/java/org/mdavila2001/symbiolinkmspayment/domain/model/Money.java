package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.util.Objects;
import java.util.regex.Pattern;

public record Money(long amountMinor, String currency) {

    private static final Pattern CURRENCY_PATTERN = Pattern.compile("^[A-Z]{3}$");

    public Money {
        if (amountMinor <= 0) {
            throw new IllegalArgumentException("amountMinor must be positive, got: " + amountMinor);
        }
        Objects.requireNonNull(currency, "currency must not be null");
        if (!CURRENCY_PATTERN.matcher(currency).matches()) {
            throw new IllegalArgumentException("currency must match ISO-4217 3-letter uppercase: " + currency);
        }
    }

    public static Money ofUsd(long amountMinor) {
        return new Money(amountMinor, "USD");
    }
}

