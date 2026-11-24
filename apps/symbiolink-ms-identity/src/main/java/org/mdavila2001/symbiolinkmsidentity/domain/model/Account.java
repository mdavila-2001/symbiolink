package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.time.Instant;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountLockedException;

/** Account aggregate. Immutable: every behaviour returns the next version. */
public record Account(
        AccountId id,
        Email email,
        PasswordHash passwordHash,
        Role role,
        AccountStatus status,
        LoginAttempts attempts,
        Instant createdAt) {

    public Account {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(email, "email");
        Objects.requireNonNull(passwordHash, "passwordHash");
        Objects.requireNonNull(role, "role");
        Objects.requireNonNull(status, "status");
        Objects.requireNonNull(attempts, "attempts");
        Objects.requireNonNull(createdAt, "createdAt");
    }

    /** Factory Method: a brand-new, active, plain user account. */
    public static Account registerNew(Email email, PasswordHash passwordHash, Instant now) {
        return new Account(
                AccountId.newId(), email, passwordHash, Role.ROLE_USER, AccountStatus.ACTIVE,
                LoginAttempts.none(), now);
    }

    /**
     * Status first (a suspended account must learn it is suspended), then the temporary lock.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.IdentityDomainException when it may not log in
     */
    public void ensureCanAuthenticate(Instant now) {
        ensureStatusAllowsAuthentication();
        ensureNotLocked(now);
    }

    public void ensureStatusAllowsAuthentication() {
        status.toState().ensureCanAuthenticate();
    }

    /** Checked before the password so a locked account is never used as a password-guessing oracle. */
    public void ensureNotLocked(Instant now) {
        attempts.activeLockAt(now).ifPresent(until -> {
            throw new AccountLockedException(until);
        });
    }

    public Account registerFailedAttempt(Instant now) {
        return withAttempts(attempts.recordFailureAt(now));
    }

    public Account registerSuccessfulLogin() {
        return withAttempts(LoginAttempts.none());
    }

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException when not allowed */
    public Account suspend() {
        return withStatus(status.toState().statusAfterSuspension());
    }

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException when not allowed */
    public Account reactivate() {
        return withStatus(status.toState().statusAfterReactivation());
    }

    private Account withAttempts(LoginAttempts next) {
        return new Account(id, email, passwordHash, role, status, next, createdAt);
    }

    private Account withStatus(AccountStatus next) {
        return new Account(id, email, passwordHash, role, next, attempts, createdAt);
    }
}
