package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RefreshSessionCommand;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidRefreshTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshTokenGenerator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Rotating refresh: every token is redeemable exactly once (row lock on the session). Presenting a token that
 * was already redeemed means it leaked, so every session of that account is revoked; that revocation must
 * commit even though the request fails, hence noRollbackFor.
 */
@Service
public class RefreshSessionUseCase {

    private final RefreshSessionRepository sessions;
    private final AccountRepository accounts;
    private final RefreshTokenGenerator refreshTokens;
    private final SessionTokenIssuer tokens;
    private final Clock clock;

    public RefreshSessionUseCase(
            RefreshSessionRepository sessions,
            AccountRepository accounts,
            RefreshTokenGenerator refreshTokens,
            SessionTokenIssuer tokens,
            Clock clock) {
        this.sessions = sessions;
        this.accounts = accounts;
        this.refreshTokens = refreshTokens;
        this.tokens = tokens;
        this.clock = clock;
    }

    @Transactional(noRollbackFor = InvalidRefreshTokenException.class)
    public AuthTokensResult execute(RefreshSessionCommand command) {
        Instant now = clock.instant();
        RefreshSession session = sessions.findByTokenHashForUpdate(refreshTokens.hashOf(command.refreshToken()))
                .orElseThrow(InvalidRefreshTokenException::new);
        if (!session.isUsableAt(now)) {
            throw reject(session, now);
        }
        Account account = accounts.findById(session.accountId()).orElseThrow(InvalidRefreshTokenException::new);
        account.ensureStatusAllowsAuthentication();
        sessions.save(session.revokeAt(now));
        return tokens.issueFor(account, command.client(), now);
    }

    private InvalidRefreshTokenException reject(RefreshSession session, Instant now) {
        if (session.isRevoked()) {
            sessions.revokeAllActive(session.accountId(), now);
        }
        return new InvalidRefreshTokenException();
    }
}
