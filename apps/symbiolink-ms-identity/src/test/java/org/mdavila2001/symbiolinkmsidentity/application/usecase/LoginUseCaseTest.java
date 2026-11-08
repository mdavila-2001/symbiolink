package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.LoginCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountLockedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidCredentialsException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.PasswordHasher;
import org.mockito.ArgumentCaptor;

class LoginUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final PasswordHash HASH = new PasswordHash("$argon2id$stored");
    private static final AuthTokensResult TOKENS = new AuthTokensResult("access", "refresh", 900);

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final PasswordHasher hasher = mock(PasswordHasher.class);
    private final SessionTokenIssuer tokens = mock(SessionTokenIssuer.class);
    private final LoginUseCase useCase =
            new LoginUseCase(accounts, hasher, tokens, Clock.fixed(NOW, ZoneOffset.UTC));

    private static Account account() {
        return Account.registerNew(Email.of("a@b.io"), HASH, NOW.minusSeconds(3600));
    }

    private static LoginCommand command(String password) {
        return new LoginCommand("A@B.io", password, ClientContext.unknown());
    }

    private void accountExists(Account account) {
        when(accounts.findByEmailForUpdate(Email.of("a@b.io"))).thenReturn(Optional.of(account));
    }

    @Test
    void issuesTokensWhenThePasswordMatches() {
        Account account = account();
        accountExists(account);
        when(hasher.matches("right-pass", HASH)).thenReturn(true);
        when(tokens.issueFor(account, ClientContext.unknown(), NOW)).thenReturn(TOKENS);

        assertThat(useCase.execute(command("right-pass"))).isEqualTo(TOKENS);
        verify(accounts, never()).save(any());
    }

    @Test
    void aWrongPasswordCountsAsAFailedAttemptAndIsReportedAsInvalidCredentials() {
        accountExists(account());
        when(hasher.matches("wrong", HASH)).thenReturn(false);

        assertThatThrownBy(() -> useCase.execute(command("wrong"))).isInstanceOf(InvalidCredentialsException.class);

        ArgumentCaptor<Account> saved = ArgumentCaptor.forClass(Account.class);
        verify(accounts).save(saved.capture());
        assertThat(saved.getValue().attempts().failed()).isEqualTo(1);
        verify(tokens, never()).issueFor(any(), any(), any());
    }

    @Test
    void anUnknownEmailLooksExactlyLikeAWrongPasswordAndStillSpendsHashingTime() {
        when(accounts.findByEmailForUpdate(any())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(command("whatever"))).isInstanceOf(InvalidCredentialsException.class);

        verify(hasher, times(1)).matches(any(), any());
        verify(accounts, never()).save(any());
    }

    @Test
    void aMalformedEmailIsInvalidCredentialsNotAValidationError() {
        var malformed = new LoginCommand("nope", "x", ClientContext.unknown());

        assertThatThrownBy(() -> useCase.execute(malformed)).isInstanceOf(InvalidCredentialsException.class);
    }

    @Test
    void aLockedAccountIsRejectedWithoutCheckingThePassword() {
        Account locked = account();
        for (int i = 0; i < 5; i++) {
            locked = locked.registerFailedAttempt(NOW);
        }
        accountExists(locked);

        assertThatThrownBy(() -> useCase.execute(command("right-pass"))).isInstanceOf(AccountLockedException.class);

        verify(hasher, never()).matches(any(), any());
    }

    @Test
    void aSuspendedAccountIsOnlyRevealedAfterTheRightPassword() {
        Account base = account();
        Account suspended = new Account(base.id(), base.email(), base.passwordHash(), base.role(),
                AccountStatus.SUSPENDED, base.attempts(), base.createdAt());
        accountExists(suspended);
        when(hasher.matches("wrong", HASH)).thenReturn(false);
        when(hasher.matches("right-pass", HASH)).thenReturn(true);

        assertThatThrownBy(() -> useCase.execute(command("wrong"))).isInstanceOf(InvalidCredentialsException.class);
        assertThatThrownBy(() -> useCase.execute(command("right-pass"))).isInstanceOf(AccountSuspendedException.class);
    }

    @Test
    void aSuccessfulLoginClearsPreviousFailures() {
        Account failing = account().registerFailedAttempt(NOW).registerFailedAttempt(NOW);
        accountExists(failing);
        when(hasher.matches("right-pass", HASH)).thenReturn(true);
        when(tokens.issueFor(any(), any(), any())).thenReturn(TOKENS);

        useCase.execute(command("right-pass"));

        ArgumentCaptor<Account> saved = ArgumentCaptor.forClass(Account.class);
        verify(accounts).save(saved.capture());
        assertThat(saved.getValue().attempts().failed()).isZero();
    }
}
