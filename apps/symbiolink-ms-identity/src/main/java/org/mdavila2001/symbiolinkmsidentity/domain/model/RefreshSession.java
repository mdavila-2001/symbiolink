package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Instant;
import java.util.Objects;

/** One opened refresh session; only the SHA-256 of its token is known. */
public record RefreshSession(
        SessionId id,
        AccountId accountId,
        RefreshTokenHash tokenHash,
        ClientContext client,
        SessionLifetime lifetime) {

    public RefreshSession {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(accountId, "accountId");
        Objects.requireNonNull(tokenHash, "tokenHash");
        Objects.requireNonNull(client, "client");
        Objects.requireNonNull(lifetime, "lifetime");
    }

    /** Factory Method: a fresh session whose origin is unknown until {@link #from(ClientContext)}. */
    public static RefreshSession issue(AccountId accountId, RefreshTokenHash tokenHash, SessionLifetime lifetime) {
        return new RefreshSession(SessionId.newId(), accountId, tokenHash, ClientContext.unknown(), lifetime);
    }

    public RefreshSession from(ClientContext origin) {
        return new RefreshSession(id, accountId, tokenHash, origin, lifetime);
    }

    public boolean isUsableAt(Instant now) {
        return lifetime.isUsableAt(now);
    }

    public boolean isRevoked() {
        return lifetime.isRevoked();
    }

    public RefreshSession revokeAt(Instant now) {
        return new RefreshSession(id, accountId, tokenHash, client, lifetime.revokeAt(now));
    }
}
