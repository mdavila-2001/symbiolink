package org.mdavila2001.symbiolinkmsidentity.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Mirrors identity_core.refresh_sessions; account_id is a plain column, the aggregate boundary is the id. */
@Entity
@Table(name = "refresh_sessions", schema = "identity_core")
public class RefreshSessionJpaEntity {

    @Id
    @Column(name = "id", nullable = false, updatable = false)
    private UUID id;

    @Column(name = "account_id", nullable = false, updatable = false)
    private UUID accountId;

    @Column(name = "token_hash", nullable = false, updatable = false, length = 255)
    private String tokenHash;

    @Column(name = "device_fingerprint", updatable = false, length = 255)
    private String deviceFingerprint;

    @Column(name = "ip_address", updatable = false, length = 45)
    private String ipAddress;

    @Column(name = "expires_at", nullable = false, updatable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at")
    private Instant revokedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected RefreshSessionJpaEntity() {
        // Required by JPA
    }

    public RefreshSessionJpaEntity(UUID id, UUID accountId, String tokenHash, Instant createdAt) {
        this.id = id;
        this.accountId = accountId;
        this.tokenHash = tokenHash;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public UUID getAccountId() {
        return accountId;
    }

    public String getTokenHash() {
        return tokenHash;
    }

    public String getDeviceFingerprint() {
        return deviceFingerprint;
    }

    public String getIpAddress() {
        return ipAddress;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public Instant getRevokedAt() {
        return revokedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void applyOrigin(String ip, String fingerprint) {
        this.ipAddress = ip;
        this.deviceFingerprint = fingerprint;
    }

    public void applyLifetime(Instant expires, Instant revoked) {
        this.expiresAt = expires;
        this.revokedAt = revoked;
    }
}
