package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.LogoutCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccessTokenClaims;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccessTokenVerifier;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.TokenBlacklist;

class LogoutUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");

    private final AccessTokenVerifier verifier = mock(AccessTokenVerifier.class);
    private final TokenBlacklist blacklist = mock(TokenBlacklist.class);
    private final RefreshSessionRepository sessions = mock(RefreshSessionRepository.class);
    private final LogoutUseCase useCase =
            new LogoutUseCase(verifier, blacklist, sessions, Clock.fixed(NOW, ZoneOffset.UTC));

    private final AccountId caller = AccountId.newId();

    private void tokenExpiresIn(Duration remaining) {
        when(verifier.verify("jwt")).thenReturn(new AccessTokenClaims("jti-1", caller, Role.ROLE_USER, NOW.plus(remaining)));
    }

    @Test
    void blacklistsTheJtiForTheRemainingLifetimeThenRevokesTheSessions() {
        tokenExpiresIn(Duration.ofSeconds(600));

        useCase.execute(new LogoutCommand("jwt", caller));

        var order = inOrder(blacklist, sessions);
        order.verify(blacklist).revoke("jti-1", Duration.ofSeconds(600));
        order.verify(sessions).revokeAllActive(caller, NOW);
    }

    @Test
    void neverUsesATtlShorterThanOneSecond() {
        tokenExpiresIn(Duration.ofMillis(200));

        useCase.execute(new LogoutCommand("jwt", caller));

        verify(blacklist).revoke("jti-1", Duration.ofSeconds(1));
    }

    @Test
    void aTokenOfAnotherAccountIsRejectedAndNothingIsRevoked() {
        tokenExpiresIn(Duration.ofSeconds(600));

        assertThatThrownBy(() -> useCase.execute(new LogoutCommand("jwt", AccountId.newId())))
                .isInstanceOf(InvalidAccessTokenException.class);

        verify(blacklist, never()).revoke(any(), any());
        verify(sessions, never()).revokeAllActive(any(), any());
    }

    @Test
    void anUnverifiableTokenIsRejected() {
        when(verifier.verify("jwt")).thenThrow(new InvalidAccessTokenException());

        assertThatThrownBy(() -> useCase.execute(new LogoutCommand("jwt", caller)))
                .isInstanceOf(InvalidAccessTokenException.class);

        verify(blacklist, never()).revoke(any(), any());
    }

    @Test
    void failsClosedAndKeepsTheSessionsWhenTheBlacklistIsDown() {
        tokenExpiresIn(Duration.ofSeconds(600));
        doThrow(new TokenBlacklistUnavailableException()).when(blacklist).revoke(any(), any());

        assertThatThrownBy(() -> useCase.execute(new LogoutCommand("jwt", caller)))
                .isInstanceOf(TokenBlacklistUnavailableException.class);

        verify(sessions, never()).revokeAllActive(any(), any());
    }
}
