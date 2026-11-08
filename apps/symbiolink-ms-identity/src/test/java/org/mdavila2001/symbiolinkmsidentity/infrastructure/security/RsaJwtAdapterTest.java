package org.mdavila2001.symbiolinkmsidentity.infrastructure.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.jsonwebtoken.Jwts;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccessTokenException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccessTokenClaims;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.IssuedAccessToken;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;

class RsaJwtAdapterTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final Duration TTL = Duration.ofSeconds(900);

    private static KeyPair keys;
    private static KeyPair strangerKeys;

    @BeforeAll
    static void generateKeys() throws NoSuchAlgorithmException {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keys = generator.generateKeyPair();
        strangerKeys = generator.generateKeyPair();
    }

    private static RsaJwtAdapter adapterAt(Instant clockNow) {
        return new RsaJwtAdapter(keys.getPrivate(), keys.getPublic(), TTL, Clock.fixed(clockNow, ZoneOffset.UTC));
    }

    private static Account account() {
        return Account.registerNew(Email.of("a@b.io"), new PasswordHash("$argon2id$x"), NOW);
    }

    @Test
    void issuesRs256TokensWithExactlyTheClaimsTheGatewayRequires() {
        Account account = account();
        IssuedAccessToken issued = adapterAt(NOW).issueFor(account, NOW);

        var parsed = Jwts.parser().verifyWith(keys.getPublic()).clock(() -> java.util.Date.from(NOW)).build().parseSignedClaims(issued.token());
        assertThat(parsed.getHeader().getAlgorithm()).isEqualTo("RS256");
        assertThat(parsed.getPayload().getSubject()).isEqualTo(account.id().toString());
        assertThat(parsed.getPayload().getId()).isEqualTo(issued.jti());
        assertThat(parsed.getPayload().get("role", String.class)).isEqualTo("ROLE_USER");
        assertThat(parsed.getPayload().getExpiration().toInstant()).isEqualTo(NOW.plus(TTL));
        assertThat(issued.expiresAt()).isEqualTo(NOW.plus(TTL));
    }

    @Test
    void everyTokenGetsItsOwnJti() {
        RsaJwtAdapter adapter = adapterAt(NOW);

        assertThat(adapter.issueFor(account(), NOW).jti()).isNotEqualTo(adapter.issueFor(account(), NOW).jti());
    }

    @Test
    void verifiesWhatItIssued() {
        Account account = account();
        RsaJwtAdapter adapter = adapterAt(NOW);
        IssuedAccessToken issued = adapter.issueFor(account, NOW);

        AccessTokenClaims claims = adapter.verify(issued.token());

        assertThat(claims.accountId()).isEqualTo(account.id());
        assertThat(claims.jti()).isEqualTo(issued.jti());
        assertThat(claims.role()).isEqualTo(Role.ROLE_USER);
        assertThat(claims.expiresAt()).isEqualTo(NOW.plus(TTL));
    }

    @Test
    void rejectsATokenSignedWithAnotherKey() {
        String forged = Jwts.builder().subject("x").signWith(strangerKeys.getPrivate(), Jwts.SIG.RS256).compact();

        assertThatThrownBy(() -> adapterAt(NOW).verify(forged)).isInstanceOf(InvalidAccessTokenException.class);
    }

    @Test
    void rejectsAnExpiredToken() {
        String token = adapterAt(NOW).issueFor(account(), NOW).token();

        assertThatThrownBy(() -> adapterAt(NOW.plus(TTL).plusSeconds(1)).verify(token))
                .isInstanceOf(InvalidAccessTokenException.class);
    }

    @Test
    void rejectsGarbageAndUnsignedTokens() {
        String unsigned = Base64.getUrlEncoder().withoutPadding().encodeToString("{\"alg\":\"none\"}".getBytes())
                + "." + Base64.getUrlEncoder().withoutPadding().encodeToString("{\"sub\":\"x\"}".getBytes()) + ".";

        assertThatThrownBy(() -> adapterAt(NOW).verify("not-a-jwt")).isInstanceOf(InvalidAccessTokenException.class);
        assertThatThrownBy(() -> adapterAt(NOW).verify(unsigned)).isInstanceOf(InvalidAccessTokenException.class);
    }

    @Test
    void rejectsATokenWithoutTheRoleClaim() {
        String token = Jwts.builder()
                .subject(account().id().toString()).id("j1")
                .expiration(java.util.Date.from(NOW.plus(TTL)))
                .signWith(keys.getPrivate(), Jwts.SIG.RS256).compact();

        assertThatThrownBy(() -> adapterAt(NOW).verify(token)).isInstanceOf(InvalidAccessTokenException.class);
    }
}
