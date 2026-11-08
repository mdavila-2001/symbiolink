package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Duration;
import java.time.Instant;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;
import org.mdavila2001.symbiolinkmsidentity.application.dto.TokenLifetimes;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.domain.model.GeneratedRefreshToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.IssuedAccessToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.SessionLifetime;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccessTokenIssuer;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshSessionRepository;
import org.mdavila2001.symbiolinkmsidentity.domain.port.RefreshTokenGenerator;
import org.springframework.stereotype.Component;

/** Shared by login and refresh: one access token plus one freshly persisted refresh session. */
@Component
public class SessionTokenIssuer {

    private final AccessTokenIssuer accessTokens;
    private final RefreshTokenGenerator refreshTokens;
    private final RefreshSessionRepository sessions;
    private final TokenLifetimes lifetimes;

    public SessionTokenIssuer(
            AccessTokenIssuer accessTokens,
            RefreshTokenGenerator refreshTokens,
            RefreshSessionRepository sessions,
            TokenLifetimes lifetimes) {
        this.accessTokens = accessTokens;
        this.refreshTokens = refreshTokens;
        this.sessions = sessions;
        this.lifetimes = lifetimes;
    }

    public AuthTokensResult issueFor(Account account, ClientContext client, Instant now) {
        IssuedAccessToken access = accessTokens.issueFor(account, now);
        GeneratedRefreshToken refresh = refreshTokens.generate();
        sessions.save(RefreshSession
                .issue(account.id(), refresh.hash(), SessionLifetime.startingAt(now, lifetimes.refresh()))
                .from(client));
        return new AuthTokensResult(
                access.token(), refresh.plainText(), Duration.between(now, access.expiresAt()).toSeconds());
    }
}
