package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.domain.event.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.domain.model.PasswordHash;
import org.mdavila2001.symbiolinkmsidentity.support.IntegrationTestBase;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class JdbcOutboxRepositoryAdapterTest extends IntegrationTestBase {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00.123456Z");

    @Autowired
    private JdbcOutboxRepositoryAdapter outbox;

    @Autowired
    private TransactionTemplate transaction;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private JsonMapper mapper;

    private static UserRegisteredEvent event(String email) {
        Account account = Account.registerNew(Email.of(email), new PasswordHash("$argon2id$h"), NOW);
        return UserRegisteredEvent.about(account, NOW);
    }

    @Test
    void refusesToEnqueueOutsideATransaction() {
        assertThatThrownBy(() -> outbox.enqueue(event("a@b.io"))).isInstanceOf(IllegalTransactionStateException.class);
    }

    @Test
    void storesTheCatalogueEnvelopeWithTheEventIdAsRowId() throws Exception {
        UserRegisteredEvent event = event("Dev@Symbio.io");
        transaction.executeWithoutResult(s -> outbox.enqueue(event));

        List<OutboxMessage> pending = transaction.execute(s -> outbox.lockPendingBatch(10));

        assertThat(pending).hasSize(1);
        assertThat(pending.getFirst().id()).isEqualTo(event.eventId());
        assertThat(pending.getFirst().eventType()).isEqualTo("identity.user.registered");
        JsonNode body = mapper.readTree(pending.getFirst().payload());
        assertThat(body.get("eventId").asString()).isEqualTo(event.eventId().toString());
        assertThat(body.get("eventType").asString()).isEqualTo("identity.user.registered");
        assertThat(body.get("aggregateId").asString()).isEqualTo(event.accountId().toString());
        assertThat(body.get("occurredAt").asString()).isEqualTo("2026-11-07T12:00:00.123Z");
        assertThat(body.get("payload").get("accountId").asString()).isEqualTo(event.accountId().toString());
        assertThat(body.get("payload").get("email").asString()).isEqualTo("dev@symbio.io");
        assertThat(body.get("payload").get("role").asString()).isEqualTo("ROLE_USER");
    }

    @Test
    void aRolledBackTransactionLeavesNoMessage() {
        transaction.executeWithoutResult(s -> {
            outbox.enqueue(event("gone@b.io"));
            s.setRollbackOnly();
        });

        List<OutboxMessage> pending = transaction.execute(s -> outbox.lockPendingBatch(10));

        assertThat(pending).isEmpty();
    }

    @Test
    void publishedMessagesLeaveThePendingBatchAndFailuresCountAttempts() {
        UserRegisteredEvent first = event("one@b.io");
        UserRegisteredEvent second = event("two@b.io");
        transaction.executeWithoutResult(s -> {
            outbox.enqueue(first);
            outbox.enqueue(second);
        });

        transaction.executeWithoutResult(s -> {
            outbox.markPublished(first.eventId(), NOW);
            outbox.recordFailedAttempt(second.eventId());
        });

        List<OutboxMessage> pending = transaction.execute(s -> outbox.lockPendingBatch(10));
        assertThat(pending).extracting(OutboxMessage::id).containsExactly(second.eventId());
        assertThat(pending.getFirst().attempts()).isEqualTo(1);
        assertThat(jdbc.sql("SELECT count(*) FROM identity_infra.outbox_messages WHERE published_at IS NOT NULL")
                .query(Integer.class).single()).isEqualTo(1);
    }

    @Test
    void respectsTheBatchLimit() {
        transaction.executeWithoutResult(s -> {
            outbox.enqueue(event("1@b.io"));
            outbox.enqueue(event("2@b.io"));
            outbox.enqueue(event("3@b.io"));
        });

        List<OutboxMessage> batch = transaction.execute(s -> outbox.lockPendingBatch(2));

        assertThat(batch).hasSize(2);
    }

    @Test
    void unknownIdsAreIgnored() {
        transaction.executeWithoutResult(s -> outbox.enqueue(event("a@b.io")));

        transaction.executeWithoutResult(s -> outbox.markPublished(UUID.randomUUID(), NOW));

        List<OutboxMessage> pending = transaction.execute(s -> outbox.lockPendingBatch(10));
        assertThat(pending).hasSize(1);
    }
}
