package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Objects;

/** SHA-256 digest of an opaque refresh token; the token itself is never stored. */
public record RefreshTokenHash(String value) {

    public RefreshTokenHash {
        Objects.requireNonNull(value, "value");
        if (value.isBlank()) {
            throw new IllegalArgumentException("refresh token hash must not be blank");
        }
    }

    @Override
    public String toString() {
        return "RefreshTokenHash[redacted]";
    }
}
