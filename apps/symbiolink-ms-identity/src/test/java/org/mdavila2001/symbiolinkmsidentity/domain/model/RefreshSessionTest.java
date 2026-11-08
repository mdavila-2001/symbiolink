package org.mdavila2001.symbiolinkmsidentity.domain.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class RefreshSessionTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final Duration WEEK = Duration.ofDays(7);

    private static RefreshSession freshSession() {
        return RefreshSession.issue(AccountId.newId(), new RefreshTokenHash("abc"), SessionLifetime.startingAt(NOW, WEEK));
    }

    @Test
    void aFreshSessionIsUsableUntilItExpires() {
        RefreshSession session = freshSession();

        assertThat(session.isUsableAt(NOW)).isTrue();
        assertThat(session.isUsableAt(NOW.plus(WEEK).minusSeconds(1))).isTrue();
        assertThat(session.isUsableAt(NOW.plus(WEEK))).isFalse();
    }

    @Test
    void revokingMakesItUnusableAndRecordsWhen() {
        RefreshSession revoked = freshSession().revokeAt(NOW.plusSeconds(10));

        assertThat(revoked.isRevoked()).isTrue();
        assertThat(revoked.isUsableAt(NOW.plusSeconds(11))).isFalse();
        assertThat(revoked.lifetime().revokedAt()).contains(NOW.plusSeconds(10));
    }

    @Test
    void revokingTwiceKeepsTheFirstRevocationInstant() {
        RefreshSession revoked = freshSession().revokeAt(NOW.plusSeconds(10)).revokeAt(NOW.plusSeconds(99));

        assertThat(revoked.lifetime().revokedAt()).contains(NOW.plusSeconds(10));
    }

    @Test
    void anIssuedSessionHasAnUnknownOriginUntilItIsSet() {
        RefreshSession session = freshSession();

        assertThat(session.client()).isEqualTo(ClientContext.unknown());
        assertThat(session.from(ClientContext.of("10.0.0.1", "JUnit")).client().ipAddress()).contains("10.0.0.1");
    }

    @Test
    void clientContextTrimsBlanksAndTruncates() {
        ClientContext context = ClientContext.of("  ", "x".repeat(400));

        assertThat(context.ipAddress()).isEmpty();
        assertThat(context.deviceFingerprint()).hasValueSatisfying(value -> assertThat(value).hasSize(255));
    }

    @Test
    void tokenHashesNeverAppearInToString() {
        assertThat(freshSession().tokenHash().toString()).doesNotContain("abc");
    }
}
