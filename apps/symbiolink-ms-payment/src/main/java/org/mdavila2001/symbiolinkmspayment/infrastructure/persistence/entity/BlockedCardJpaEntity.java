package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "blocked_cards", schema = "payments_core")
public class BlockedCardJpaEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "card_fingerprint", nullable = false, unique = true, length = 64)
    private String cardFingerprint;

    @Column(name = "card_last4", nullable = false, length = 4)
    private String cardLast4;

    @Column(name = "card_brand", nullable = false, length = 32)
    private String cardBrand;

    @Column(name = "status", nullable = false, length = 16)
    private String status;

    @Column(name = "reason_code", nullable = false, length = 64)
    private String reasonCode;

    @Column(name = "reason_message", nullable = false, length = 500)
    private String reasonMessage;

    @Column(name = "failed_attempts", nullable = false)
    private int failedAttempts;

    @Column(name = "blocked_at", nullable = false)
    private Instant blockedAt;

    @Column(name = "unblocked_at")
    private Instant unblockedAt;

    @Column(name = "unblocked_by_admin_id")
    private UUID unblockedByAdminId;

    @Column(name = "unblock_reason", length = 500)
    private String unblockReason;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public BlockedCardJpaEntity() {}

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getCardFingerprint() { return cardFingerprint; }
    public void setCardFingerprint(String cardFingerprint) { this.cardFingerprint = cardFingerprint; }

    public String getCardLast4() { return cardLast4; }
    public void setCardLast4(String cardLast4) { this.cardLast4 = cardLast4; }

    public String getCardBrand() { return cardBrand; }
    public void setCardBrand(String cardBrand) { this.cardBrand = cardBrand; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getReasonCode() { return reasonCode; }
    public void setReasonCode(String reasonCode) { this.reasonCode = reasonCode; }

    public String getReasonMessage() { return reasonMessage; }
    public void setReasonMessage(String reasonMessage) { this.reasonMessage = reasonMessage; }

    public int getFailedAttempts() { return failedAttempts; }
    public void setFailedAttempts(int failedAttempts) { this.failedAttempts = failedAttempts; }

    public Instant getBlockedAt() { return blockedAt; }
    public void setBlockedAt(Instant blockedAt) { this.blockedAt = blockedAt; }

    public Instant getUnblockedAt() { return unblockedAt; }
    public void setUnblockedAt(Instant unblockedAt) { this.unblockedAt = unblockedAt; }

    public UUID getUnblockedByAdminId() { return unblockedByAdminId; }
    public void setUnblockedByAdminId(UUID unblockedByAdminId) { this.unblockedByAdminId = unblockedByAdminId; }

    public String getUnblockReason() { return unblockReason; }
    public void setUnblockReason(String unblockReason) { this.unblockReason = unblockReason; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
