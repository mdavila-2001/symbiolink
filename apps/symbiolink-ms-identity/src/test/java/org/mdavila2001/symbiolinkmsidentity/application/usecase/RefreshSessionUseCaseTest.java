package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RefreshSessionCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidRefreshTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.SessionLifetime;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshTokenGenerator;
import org.mockito.ArgumentCaptor;

class RefreshSessionUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final RefreshTokenHash HASH = new RefreshTokenHash("digest");
    private static final AuthTokensResult TOKENS = new AuthTokensResult("access", "refresh", 900);
    private static final RefreshSessionCommand COMMAND = new RefreshSessionCommand("plain", ClientContext.unknown());

    private final RefreshSessionRepository sessions = mock(RefreshSessionRepository.class);
    private final AccountRepository accounts = mock(AccountRepository.class);
    private final RefreshTokenGenerator refreshTokens = mock(RefreshTokenGenerator.class);
    private final SessionTokenIssuer tokens = mock(SessionTokenIssuer.class);
    private final RefreshSessionUseCase useCase =
            new RefreshSessionUseCase(sessions, accounts, refreshTokens, tokens, Clock.fixed(NOW, ZoneOffset.UTC));

    private final Account account = Account.registerNew(Email.of("a@b.io"), new PasswordHash("$argon2id$x"), NOW);

    private RefreshSession session(SessionLifetime lifetime) {
        return RefreshSession.issue(account.id(), HASH, lifetime);
    }

    private void tokenResolvesTo(RefreshSession session) {
        when(refreshTokens.hashOf("plain")).thenReturn(HASH);
        when(sessions.findByTokenHashForUpdate(HASH)).thenReturn(Optional.of(session));
    }

    @Test
    void redeemsAnActiveTokenRevokingTheOldSessionAndIssuingNewOnes() {
        RefreshSession active = session(SessionLifetime.startingAt(NOW.minusSeconds(60), Duration.ofDays(7)));
        tokenResolvesTo(active);
        when(accounts.findById(account.id())).thenReturn(Optional.of(account));
        when(tokens.issueFor(account, ClientContext.unknown(), NOW)).thenReturn(TOKENS);

        assertThat(useCase.execute(COMMAND)).isEqualTo(TOKENS);

        ArgumentCaptor<RefreshSession> saved = ArgumentCaptor.forClass(RefreshSession.class);
        verify(sessions).save(saved.capture());
        assertThat(saved.getValue().id()).isEqualTo(active.id());
        assertThat(saved.getValue().lifetime().revokedAt()).contains(NOW);
    }

    @Test
    void anUnknownTokenIsInvalid() {
        when(refreshTokens.hashOf("plain")).thenReturn(HASH);
        when(sessions.findByTokenHashForUpdate(HASH)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(COMMAND)).isInstanceOf(InvalidRefreshTokenException.class);

        verify(sessions, never()).revokeAllActive(any(), any());
    }

    @Test
    void anExpiredTokenIsInvalidButDoesNotRevokeTheOtherSessions() {
        tokenResolvesTo(session(SessionLifetime.startingAt(NOW.minus(Duration.ofDays(8)), Duration.ofDays(7))));

        assertThatThrownBy(() -> useCase.execute(COMMAND)).isInstanceOf(InvalidRefreshTokenException.class);

        verify(sessions, never()).revokeAllActive(any(), any());
        verify(tokens, never()).issueFor(any(), any(), any());
    }

    @Test
    void reusingARedeemedTokenRevokesEverySessionOfTheAccount() {
        RefreshSession used = session(SessionLifetime.startingAt(NOW.minusSeconds(60), Duration.ofDays(7)))
                .revokeAt(NOW.minusSeconds(30));
        tokenResolvesTo(used);

        assertThatThrownBy(() -> useCase.execute(COMMAND)).isInstanceOf(InvalidRefreshTokenException.class);

        verify(sessions).revokeAllActive(account.id(), NOW);
        verify(tokens, never()).issueFor(any(), any(), any());
    }

    @Test
    void aSuspendedAccountCannotRefresh() {
        tokenResolvesTo(session(SessionLifetime.startingAt(NOW.minusSeconds(60), Duration.ofDays(7))));
        Account suspended = new Account(account.id(), account.email(), account.passwordHash(), account.role(),
                AccountStatus.SUSPENDED, account.attempts(), account.createdAt());
        when(accounts.findById(account.id())).thenReturn(Optional.of(suspended));

        assertThatThrownBy(() -> useCase.execute(COMMAND)).isInstanceOf(AccountSuspendedException.class);

        verify(sessions, never()).save(any());
    }

    @Test
    void aSessionWhoseAccountVanishedIsInvalid() {
        tokenResolvesTo(session(SessionLifetime.startingAt(NOW.minusSeconds(60), Duration.ofDays(7))));
        when(accounts.findById(account.id())).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(COMMAND)).isInstanceOf(InvalidRefreshTokenException.class);
    }
}
