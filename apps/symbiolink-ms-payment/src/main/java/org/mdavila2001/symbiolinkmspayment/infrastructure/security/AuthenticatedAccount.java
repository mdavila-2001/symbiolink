package org.mdavila2001.symbiolinkmspayment.infrastructure.security;

import java.util.Objects;
import java.util.UUID;

public record AuthenticatedAccount(UUID accountId, String role) {

    public static final String DEFAULT_ROLE = "ROLE_USER";

    public AuthenticatedAccount {
        Objects.requireNonNull(accountId, "accountId must not be null");
        role = normalizeRole(role);
    }

    private static String normalizeRole(String candidate) {
        if (candidate == null || candidate.isBlank()) {
            return DEFAULT_ROLE;
        }
        return candidate.trim();
    }
}

