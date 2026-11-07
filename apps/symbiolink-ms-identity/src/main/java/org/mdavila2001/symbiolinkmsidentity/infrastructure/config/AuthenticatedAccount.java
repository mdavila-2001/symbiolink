package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import java.util.Objects;
import java.util.UUID;

/** Identity forwarded by the gateway after it verified the JWT. */
public record AuthenticatedAccount(UUID accountId, String role) {

    private static final String DEFAULT_ROLE = "ROLE_USER";

    public AuthenticatedAccount {
        Objects.requireNonNull(accountId, "accountId");
        role = role == null || role.isBlank() ? DEFAULT_ROLE : role.trim();
    }
}
