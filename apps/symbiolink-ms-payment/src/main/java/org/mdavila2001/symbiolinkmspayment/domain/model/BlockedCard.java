package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidCardBlockStateException;

public class BlockedCard {

    private static final int MAX_REASON_LENGTH = 500;

    private final UUID id;
    private final String cardFingerprint;
    private final String cardLast4;
    private final CardBrand cardBrand;
    private BlockedCardStatus status;
    private String reasonCode;
    private String reasonMessage;
    private int failedAttempts;
    private Instant blockedAt;
    private Instant unblockedAt;
    private UUID unblockedByAdminId;
    private String unblockReason;
    private Instant updatedAt;

    public BlockedCard(
            UUID id,
            String cardFingerprint,
            String cardLast4,
            CardBrand cardBrand,
            BlockedCardStatus status,
            String reasonCode,
            String reasonMessage,
            int failedAttempts,
            Instant blockedAt,
            Instant unblockedAt,
            UUID unblockedByAdminId,
            String unblockReason,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.cardFingerprint = Objects.requireNonNull(cardFingerprint, "cardFingerprint must not be null");
        this.cardLast4 = Objects.requireNonNull(cardLast4, "cardLast4 must not be null");
        this.cardBrand = Objects.requireNonNull(cardBrand, "cardBrand must not be null");
        this.status = Objects.requireNonNull(status, "status must not be null");
        this.reasonCode = Objects.requireNonNull(reasonCode, "reasonCode must not be null");
        this.reasonMessage = Objects.requireNonNull(reasonMessage, "reasonMessage must not be null");
        this.failedAttempts = failedAttempts;
        this.blockedAt = Objects.requireNonNull(blockedAt, "blockedAt must not be null");
        this.unblockedAt = unblockedAt;
        this.unblockedByAdminId = unblockedByAdminId;
        this.unblockReason = unblockReason;
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt must not be null");
    }

    public static BlockedCard createBlocked(
            SimulatedCardDescriptor card,
            String reasonCode,
            String reasonMessage,
            Instant now) {
        Objects.requireNonNull(card, "card must not be null");
        Instant timestamp = Objects.requireNonNull(now, "now must not be null");
        return new BlockedCard(
                UUID.randomUUID(),
                card.fingerprint(),
                card.last4(),
                card.brand(),
                BlockedCardStatus.BLOCKED,
                truncate(reasonCode, 64),
                truncate(reasonMessage, MAX_REASON_LENGTH),
                1,
                timestamp,
                null,
                null,
                null,
                timestamp);
    }

    public void recordBlockedAttempt(Instant now) {
        this.failedAttempts += 1;
        this.updatedAt = Objects.requireNonNull(now, "now must not be null");
    }

    public void reblock(String reasonCode, String reasonMessage, Instant now) {
        Instant timestamp = Objects.requireNonNull(now, "now must not be null");
        this.status = BlockedCardStatus.BLOCKED;
        this.reasonCode = truncate(reasonCode, 64);
        this.reasonMessage = truncate(reasonMessage, MAX_REASON_LENGTH);
        this.failedAttempts += 1;
        this.blockedAt = timestamp;
        this.unblockedAt = null;
        this.unblockedByAdminId = null;
        this.unblockReason = null;
        this.updatedAt = timestamp;
    }

    public void unblock(UUID adminAccountId, String reason, Instant now) {
        if (this.status != BlockedCardStatus.BLOCKED) {
            throw new InvalidCardBlockStateException("Blocked card is already in UNBLOCKED state");
        }
        if (reason == null || reason.isBlank()) {
            throw new InvalidCardBlockStateException("Unblock reason is required");
        }
        this.status = BlockedCardStatus.UNBLOCKED;
        this.unblockedByAdminId = Objects.requireNonNull(adminAccountId, "adminAccountId must not be null");
        this.unblockReason = truncate(reason.trim(), MAX_REASON_LENGTH);
        this.unblockedAt = Objects.requireNonNull(now, "now must not be null");
        this.updatedAt = this.unblockedAt;
    }

    public boolean isBlocked() {
        return status == BlockedCardStatus.BLOCKED;
    }

    public UUID id() { return id; }
    public String cardFingerprint() { return cardFingerprint; }
    public String cardLast4() { return cardLast4; }
    public CardBrand cardBrand() { return cardBrand; }
    public BlockedCardStatus status() { return status; }
    public String reasonCode() { return reasonCode; }
    public String reasonMessage() { return reasonMessage; }
    public int failedAttempts() { return failedAttempts; }
    public Instant blockedAt() { return blockedAt; }
    public Instant unblockedAt() { return unblockedAt; }
    public UUID unblockedByAdminId() { return unblockedByAdminId; }
    public String unblockReason() { return unblockReason; }
    public Instant updatedAt() { return updatedAt; }

    private static String truncate(String value, int maxLen) {
        String safe = value == null ? "" : value.trim();
        return safe.length() <= maxLen ? safe : safe.substring(0, maxLen);
    }
}
