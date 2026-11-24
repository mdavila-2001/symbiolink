package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccessTokenClaims;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.IssuedAccessToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccessTokenIssuer;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccessTokenVerifier;

/**
 * RS256 access tokens carrying exactly what the api-gateway requires: sub, jti, role, iat and exp.
 * The same pair verifies them here, so logout never trusts an unsigned token.
 */
public class RsaJwtAdapter implements AccessTokenIssuer, AccessTokenVerifier {

    static final String ROLE_CLAIM = "role";

    private final PrivateKey privateKey;
    private final PublicKey publicKey;
    private final Duration timeToLive;
    private final Clock clock;

    public RsaJwtAdapter(PrivateKey privateKey, PublicKey publicKey, Duration timeToLive, Clock clock) {
        this.privateKey = privateKey;
        this.publicKey = publicKey;
        this.timeToLive = timeToLive;
        this.clock = clock;
    }

    @Override
    public IssuedAccessToken issueFor(Account account, Instant now) {
        String jti = UUID.randomUUID().toString();
        Instant expiresAt = now.plus(timeToLive);
        String token = Jwts.builder()
                .subject(account.id().toString())
                .id(jti)
                .claim(ROLE_CLAIM, account.role().name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(privateKey, Jwts.SIG.RS256)
                .compact();
        return new IssuedAccessToken(token, jti, expiresAt);
    }

    @Override
    public AccessTokenClaims verify(String token) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(publicKey)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            return new AccessTokenClaims(
                    claims.getId(),
                    AccountId.of(claims.getSubject()),
                    Role.valueOf(claims.get(ROLE_CLAIM, String.class)),
                    claims.getExpiration().toInstant());
        } catch (JwtException | IllegalArgumentException | NullPointerException invalid) {
            throw new InvalidAccessTokenException();
        }
    }
}
