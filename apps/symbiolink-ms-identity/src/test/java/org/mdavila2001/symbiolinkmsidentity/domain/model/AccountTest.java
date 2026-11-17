package org.mdavila2001.symbiolinkmsidentity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountLockedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountPendingVerificationException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException;

class AccountTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");

    private static Account activeAccount() {
        return Account.registerNew(Email.of("a@b.io"), new PasswordHash("$argon2id$x"), NOW);
    }

    private static Account withStatus(AccountStatus status) {
        Account base = activeAccount();
        return new Account(base.id(), base.email(), base.passwordHash(), base.role(), status,
                base.attempts(), base.createdAt());
    }

    private static Account afterFailures(int count) {
        Account account = activeAccount();
        for (int i = 0; i < count; i++) {
            account = account.registerFailedAttempt(NOW);
        }
        return account;
    }

    @Test
    void registerNewCreatesAnActiveUserWithoutFailedAttempts() {
        Account account = activeAccount();

        assertThat(account.role()).isEqualTo(Role.ROLE_USER);
        assertThat(account.status()).isEqualTo(AccountStatus.ACTIVE);
        assertThat(account.attempts()).isEqualTo(LoginAttempts.none());
        assertThat(account.createdAt()).isEqualTo(NOW);
    }

    @Test
    void anActiveAccountMayAuthenticate() {
        assertThatCode(() -> activeAccount().ensureCanAuthenticate(NOW)).doesNotThrowAnyException();
    }

    @Test
    void aSuspendedAccountMayNotAuthenticate() {
        assertThatThrownBy(() -> withStatus(AccountStatus.SUSPENDED).ensureCanAuthenticate(NOW))
                .isInstanceOf(AccountSuspendedException.class);
    }

    @Test
    void anUnverifiedAccountMayNotAuthenticate() {
        assertThatThrownBy(() -> withStatus(AccountStatus.PENDING_VERIFICATION).ensureCanAuthenticate(NOW))
                .isInstanceOf(AccountPendingVerificationException.class);
    }

    @Test
    void fourFailuresDoNotLock() {
        Account account = afterFailures(4);

        assertThat(account.attempts().failed()).isEqualTo(4);
        assertThatCode(() -> account.ensureCanAuthenticate(NOW)).doesNotThrowAnyException();
    }

    @Test
    void theFifthFailureLocksForFifteenMinutesAndResetsTheCounter() {
        Account locked = afterFailures(5);

        assertThat(locked.attempts().failed()).isZero();
        assertThat(locked.attempts().lockedUntil()).contains(NOW.plusSeconds(15 * 60));
        assertThatThrownBy(() -> locked.ensureCanAuthenticate(NOW.plusSeconds(60)))
                .isInstanceOfSatisfying(AccountLockedException.class,
                        e -> assertThat(e.lockedUntil()).isEqualTo(NOW.plusSeconds(15 * 60)));
    }

    @Test
    void theLockExpiresAfterTheWindow() {
        Account locked = afterFailures(5);

        assertThatCode(() -> locked.ensureCanAuthenticate(NOW.plusSeconds(15 * 60 + 1))).doesNotThrowAnyException();
    }

    @Test
    void aSuccessfulLoginClearsCounterAndLock() {
        Account recovered = afterFailures(5).registerSuccessfulLogin();

        assertThat(recovered.attempts()).isEqualTo(LoginAttempts.none());
    }

    @Test
    void aSuspendedAccountReportsSuspensionBeforeTheLock() {
        Account locked = afterFailures(5);
        Account suspended = new Account(locked.id(), locked.email(), locked.passwordHash(), locked.role(),
                AccountStatus.SUSPENDED, locked.attempts(), locked.createdAt());

        assertThatThrownBy(() -> suspended.ensureCanAuthenticate(NOW))
                .isInstanceOf(AccountSuspendedException.class);
    }

    @Test
    void hashesNeverAppearInToString() {
        assertThat(activeAccount().toString()).doesNotContain("argon2id");
    }

    @Test
    void suspendsAnActiveAccount() {
        Account suspended = activeAccount().suspend();

        assertThat(suspended.status()).isEqualTo(AccountStatus.SUSPENDED);
    }

    @Test
    void suspendingASuspendedAccountRemainsSuspended() {
        Account suspended = withStatus(AccountStatus.SUSPENDED).suspend();

        assertThat(suspended.status()).isEqualTo(AccountStatus.SUSPENDED);
    }

    @Test
    void reactivatesASuspendedAccount() {
        Account reactivated = withStatus(AccountStatus.SUSPENDED).reactivate();

        assertThat(reactivated.status()).isEqualTo(AccountStatus.ACTIVE);
    }

    @Test
    void reactivatingAnActiveAccountRemainsActive() {
        Account reactivated = activeAccount().reactivate();

        assertThat(reactivated.status()).isEqualTo(AccountStatus.ACTIVE);
    }

    @Test
    void pendingVerificationAccountRejectsSuspension() {
        Account pending = withStatus(AccountStatus.PENDING_VERIFICATION);

        assertThatThrownBy(pending::suspend)
                .isInstanceOf(InvalidAccountTransitionException.class);
    }

    @Test
    void pendingVerificationAccountRejectsReactivation() {
        Account pending = withStatus(AccountStatus.PENDING_VERIFICATION);

        assertThatThrownBy(pending::reactivate)
                .isInstanceOf(InvalidAccountTransitionException.class);
    }
}
