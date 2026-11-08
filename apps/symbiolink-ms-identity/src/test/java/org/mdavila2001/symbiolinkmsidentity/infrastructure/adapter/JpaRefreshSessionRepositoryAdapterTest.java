package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;
import org.mdavila2001.symbiolinkmsidentity.domain.model.SessionLifetime;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

class JpaRefreshSessionRepositoryAdapterTest extends IntegrationTestBase {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");

    @Autowired
    private JpaAccountRepositoryAdapter accounts;

    @Autowired
    private JpaRefreshSessionRepositoryAdapter sessions;

    @Autowired
    private TransactionTemplate transaction;

    private Account account() {
        return accounts.save(Account.registerNew(Email.of("s@b.io"), new PasswordHash("$argon2id$h"), NOW));
    }

    private RefreshSession session(Account owner, String hash) {
        return RefreshSession.issue(owner.id(), new RefreshTokenHash(hash),
                SessionLifetime.startingAt(NOW, Duration.ofDays(7))).from(ClientContext.of("10.1.2.3", "JUnit/5"));
    }

    @Test
    void savesAndFindsASessionByTheHashOfItsToken() {
        Account owner = account();
        RefreshSession saved = sessions.save(session(owner, "hash-1"));

        RefreshSession found = transaction.execute(
                s -> sessions.findByTokenHashForUpdate(new RefreshTokenHash("hash-1")).orElseThrow());

        assertThat(found.id()).isEqualTo(saved.id());
        assertThat(found.client().ipAddress()).contains("10.1.2.3");
        assertThat(found.client().deviceFingerprint()).contains("JUnit/5");
        assertThat(found.lifetime().revokedAt()).isEmpty();
    }

    @Test
    void revokingASessionIsPersisted() {
        RefreshSession saved = sessions.save(session(account(), "hash-2"));

        sessions.save(saved.revokeAt(NOW.plusSeconds(5)));

        RefreshSession found = transaction.execute(
                s -> sessions.findByTokenHashForUpdate(new RefreshTokenHash("hash-2")).orElseThrow());
        assertThat(found.isRevoked()).isTrue();
    }

    @Test
    void revokeAllActiveTouchesOnlyActiveSessionsOfThatAccount() {
        Account owner = account();
        sessions.save(session(owner, "a"));
        sessions.save(session(owner, "b"));
        sessions.save(session(owner, "c").revokeAt(NOW));

        int revoked = sessions.revokeAllActive(owner.id(), NOW.plusSeconds(1));

        assertThat(revoked).isEqualTo(2);
        assertThat(sessions.revokeAllActive(owner.id(), NOW.plusSeconds(2))).isZero();
    }

    @Test
    void anUnknownHashYieldsAnEmptyOptional() {
        Optional<RefreshSession> found = transaction.execute(
                s -> sessions.findByTokenHashForUpdate(new RefreshTokenHash("nope")));

        assertThat(found).isEmpty();
    }
}
