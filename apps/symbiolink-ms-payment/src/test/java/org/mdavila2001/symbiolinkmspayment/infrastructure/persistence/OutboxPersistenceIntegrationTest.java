package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.support.RequiresLocalPostgres;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

/** Real PostgreSQL with the DML-only payments_app_user: the relay's locking is only meaningful on the real engine. */
@SpringBootTest
@ActiveProfiles("test")
@RequiresLocalPostgres
class OutboxPersistenceIntegrationTest {

    private static final long WAIT_SECONDS = 10;

    @Autowired private OutboxRepository outbox;
    @Autowired private TransactionTemplate transaction;
    @Autowired private JdbcTemplate jdbc;

    private OutboxMessage saved(String eventType) {
        OutboxMessage message = OutboxMessage.create("Payment", UUID.randomUUID().toString(), eventType, "{\"k\":1}");
        outbox.save(message);
        return message;
    }

    private boolean inPendingBatch(OutboxMessage wanted) {
        return Boolean.TRUE.equals(transaction.execute(s -> contains(outbox.lockPendingBatch(1000), wanted)));
    }

    private static boolean contains(List<OutboxMessage> batch, OutboxMessage wanted) {
        return batch.stream().anyMatch(m -> m.id().equals(wanted.id()));
    }

    @Test
    @DisplayName("Should return a pending row and stop returning it once it is marked as published")
    void shouldMarkPublished() {
        OutboxMessage message = saved("payment.succeeded");

        assertThat(inPendingBatch(message)).isTrue();
        transaction.executeWithoutResult(s -> outbox.markPublished(message.id(), Instant.parse("2026-11-11T12:00:00Z")));

        assertThat(inPendingBatch(message)).isFalse();
        assertThat(jdbc.queryForObject("SELECT published_at IS NOT NULL FROM payments_infra.outbox_messages WHERE id = ?",
                Boolean.class, message.id())).isTrue();
    }

    @Test
    @DisplayName("Should count a failed attempt and keep the row pending")
    void shouldCountFailedAttempts() {
        OutboxMessage message = saved("payment.failed");

        transaction.executeWithoutResult(s -> outbox.recordFailedAttempt(message.id()));

        assertThat(jdbc.queryForObject("SELECT attempts FROM payments_infra.outbox_messages WHERE id = ?",
                Integer.class, message.id())).isEqualTo(1);
        assertThat(inPendingBatch(message)).isTrue();
    }

    @Test
    @DisplayName("Should not hand a row locked by one relay to a second relay (SKIP LOCKED)")
    void shouldSkipLockedRows() throws Exception {
        OutboxMessage message = saved("payment.succeeded");
        CountDownLatch locked = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);

        CompletableFuture<Void> firstRelay = CompletableFuture.runAsync(() -> transaction.executeWithoutResult(s -> {
            outbox.lockPendingBatch(1000);
            locked.countDown();
            await(release);
        }));
        assertThat(locked.await(WAIT_SECONDS, TimeUnit.SECONDS)).isTrue();

        boolean secondRelaySeesIt = inPendingBatch(message);

        release.countDown();
        firstRelay.get(WAIT_SECONDS, TimeUnit.SECONDS);
        assertThat(secondRelaySeesIt).isFalse();
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await(WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        }
    }
}
