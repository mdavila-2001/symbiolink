package org.mdavila2001.symbiolinkmsidentity.domain.exception;

import java.time.Instant;
import java.util.Objects;

public final class AccountLockedException extends IdentityDomainException {

    private final Instant lockedUntil;

    public AccountLockedException(Instant lockedUntil) {
        super("This account is temporarily locked after too many failed attempts.");
        this.lockedUntil = Objects.requireNonNull(lockedUntil, "lockedUntil");
    }

    public Instant lockedUntil() {
        return lockedUntil;
    }
}
