package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.LogoutCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccessTokenClaims;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccessTokenVerifier;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.TokenBlacklist;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Revokes the presented access token in the shared blacklist (the gateway starts rejecting it at once) and
 * closes every refresh session of the account. The blacklist goes first and fails closed: if the store is
 * down the request fails instead of pretending the session ended.
 */
@Service
public class LogoutUseCase {

    private static final Duration MIN_BLACKLIST_TTL = Duration.ofSeconds(1);

    private final AccessTokenVerifier verifier;
    private final TokenBlacklist blacklist;
    private final RefreshSessionRepository sessions;
    private final Clock clock;

    public LogoutUseCase(
            AccessTokenVerifier verifier, TokenBlacklist blacklist, RefreshSessionRepository sessions, Clock clock) {
        this.verifier = verifier;
        this.blacklist = blacklist;
        this.sessions = sessions;
        this.clock = clock;
    }

    @Transactional
    public void execute(LogoutCommand command) {
        Instant now = clock.instant();
        AccessTokenClaims claims = verifier.verify(command.accessToken());
        if (!claims.accountId().equals(command.caller())) {
            throw new InvalidAccessTokenException();
        }
        blacklist.revoke(claims.jti(), remainingLifetime(claims, now));
        sessions.revokeAllActive(claims.accountId(), now);
    }

    private static Duration remainingLifetime(AccessTokenClaims claims, Instant now) {
        Duration remaining = Duration.between(now, claims.expiresAt());
        return remaining.compareTo(MIN_BLACKLIST_TTL) < 0 ? MIN_BLACKLIST_TTL : remaining;
    }
}
