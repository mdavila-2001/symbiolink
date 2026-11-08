package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Instant;
import java.util.Objects;

public record IssuedAccessToken(String token, String jti, Instant expiresAt) {

    public IssuedAccessToken {
        Objects.requireNonNull(token, "token");
        Objects.requireNonNull(jti, "jti");
        Objects.requireNonNull(expiresAt, "expiresAt");
    }

    @Override
    public String toString() {
        return "IssuedAccessToken[jti=" + jti + "]";
    }
}
