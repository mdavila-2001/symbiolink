package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public record PaymentErrorLog(
        UUID id,
        UUID paymentId,
        UUID accountId,
        String cardFingerprint,
        String cardLast4,
        CardBrand cardBrand,
        String errorCode,
        String errorMessage,
        Instant createdAt) {

    private static final int MAX_MESSAGE_LENGTH = 500;
    private static final int MAX_CODE_LENGTH = 64;

    public static PaymentErrorLog create(
            UUID paymentId,
            UUID accountId,
            SimulatedCardDescriptor card,
            String errorCode,
            String errorMessage,
            Instant createdAt) {
        Objects.requireNonNull(accountId, "accountId must not be null");
        Objects.requireNonNull(card, "card must not be null");
        return new PaymentErrorLog(
                UUID.randomUUID(),
                paymentId,
                accountId,
                card.fingerprint(),
                card.last4(),
                card.brand(),
                truncate(errorCode, MAX_CODE_LENGTH),
                truncate(errorMessage, MAX_MESSAGE_LENGTH),
                Objects.requireNonNull(createdAt, "createdAt must not be null"));
    }

    private static String truncate(String value, int maxLen) {
        String safe = value == null ? "" : value.trim();
        return safe.length() <= maxLen ? safe : safe.substring(0, maxLen);
    }
}
