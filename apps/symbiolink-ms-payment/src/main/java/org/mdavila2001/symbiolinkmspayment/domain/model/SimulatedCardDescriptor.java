package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.util.Objects;
import java.util.regex.Pattern;

public record SimulatedCardDescriptor(
        String fingerprint,
        String last4,
        CardBrand brand) {

    private static final Pattern FINGERPRINT_PATTERN = Pattern.compile("^[0-9a-f]{64}$");
    private static final Pattern LAST4_PATTERN = Pattern.compile("^[0-9]{4}$");

    public SimulatedCardDescriptor {
        Objects.requireNonNull(fingerprint, "fingerprint must not be null");
        Objects.requireNonNull(last4, "last4 must not be null");
        Objects.requireNonNull(brand, "brand must not be null");
        if (!FINGERPRINT_PATTERN.matcher(fingerprint).matches()) {
            throw new IllegalArgumentException("fingerprint must be a 64-char SHA-256 hex digest");
        }
        if (!LAST4_PATTERN.matcher(last4).matches()) {
            throw new IllegalArgumentException("last4 must be 4 numeric digits");
        }
    }
}
