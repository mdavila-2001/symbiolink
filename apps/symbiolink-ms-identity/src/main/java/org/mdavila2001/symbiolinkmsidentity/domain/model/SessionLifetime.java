package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

public record SessionLifetime(Instant issuedAt, Instant expiresAt, Optional<Instant> revokedAt) {

    public SessionLifetime {
        Objects.requireNonNull(issuedAt, "issuedAt");
        Objects.requireNonNull(expiresAt, "expiresAt");
        Objects.requireNonNull(revokedAt, "revokedAt");
    }

    public static SessionLifetime startingAt(Instant now, Duration timeToLive) {
        return new SessionLifetime(now, now.plus(timeToLive), Optional.empty());
    }

    public boolean isRevoked() {
        return revokedAt.isPresent();
    }

    public boolean isUsableAt(Instant now) {
        return !isRevoked() && expiresAt.isAfter(now);
    }

    public SessionLifetime revokeAt(Instant now) {
        return isRevoked() ? this : new SessionLifetime(issuedAt, expiresAt, Optional.of(now));
    }
}
