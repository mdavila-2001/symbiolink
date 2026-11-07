package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Instant;
import java.util.Objects;

/** The claims the api-gateway requires: sub, jti, role and exp. */
public record AccessTokenClaims(String jti, AccountId accountId, Role role, Instant expiresAt) {

    public AccessTokenClaims {
        Objects.requireNonNull(jti, "jti");
        Objects.requireNonNull(accountId, "accountId");
        Objects.requireNonNull(role, "role");
        Objects.requireNonNull(expiresAt, "expiresAt");
    }
}
