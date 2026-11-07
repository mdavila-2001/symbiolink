package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Objects;

/** The opaque token handed to the client plus the digest that is persisted. */
public record GeneratedRefreshToken(String plainText, RefreshTokenHash hash) {

    public GeneratedRefreshToken {
        Objects.requireNonNull(plainText, "plainText");
        Objects.requireNonNull(hash, "hash");
    }

    @Override
    public String toString() {
        return "GeneratedRefreshToken[redacted]";
    }
}
