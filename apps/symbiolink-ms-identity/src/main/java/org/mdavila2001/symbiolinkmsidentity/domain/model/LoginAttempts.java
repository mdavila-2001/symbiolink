package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;

/** Failed-login counter and lock window (failed_login_attempts / locked_until in the DDL). */
public record LoginAttempts(int failed, Optional<Instant> lockedUntil) {

    public static final int MAX_FAILED_ATTEMPTS = 5;
    public static final Duration LOCK_DURATION = Duration.ofMinutes(15);

    public LoginAttempts {
        Objects.requireNonNull(lockedUntil, "lockedUntil");
        if (failed < 0) {
            throw new IllegalArgumentException("failed attempts must not be negative");
        }
    }

    public static LoginAttempts none() {
        return new LoginAttempts(0, Optional.empty());
    }

    /** The lock that is in force at {@code now}, if any. */
    public Optional<Instant> activeLockAt(Instant now) {
        return lockedUntil.filter(until -> until.isAfter(now));
    }

    /** The fifth consecutive failure starts the lock window and resets the counter. */
    public LoginAttempts recordFailureAt(Instant now) {
        int next = failed + 1;
        if (next >= MAX_FAILED_ATTEMPTS) {
            return new LoginAttempts(0, Optional.of(now.plus(LOCK_DURATION)));
        }
        return new LoginAttempts(next, lockedUntil);
    }
}
