package org.mdavila2001.symbiolinkmsidentity.infrastructure.adapter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.event.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * identity_infra.outbox_messages through JDBC: it needs jsonb casts and FOR UPDATE SKIP LOCKED, and it
 * joins the JPA transaction because both use the same DataSource connection.
 */
@Component
public class JdbcOutboxRepositoryAdapter implements OutboxRepository {

    private static final String INSERT = """
            INSERT INTO identity_infra.outbox_messages (id, aggregate_type, aggregate_id, event_type, payload)
            VALUES (:id, :aggregateType, :aggregateId, :eventType, CAST(:payload AS jsonb))
            """;
    private static final String LOCK_PENDING = """
            SELECT id, event_type, CAST(payload AS text) AS payload, attempts
            FROM identity_infra.outbox_messages
            WHERE published_at IS NULL
            ORDER BY created_at ASC
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
            """;
    private static final String MARK_PUBLISHED =
            "UPDATE identity_infra.outbox_messages SET published_at = :publishedAt WHERE id = :id";
    private static final String RECORD_FAILURE =
            "UPDATE identity_infra.outbox_messages SET attempts = attempts + 1 WHERE id = :id";

    private final JdbcClient jdbc;
    private final JsonMapper mapper;

    public JdbcOutboxRepositoryAdapter(JdbcClient jdbc, JsonMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(UserRegisteredEvent event) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("accountId", event.accountId().toString());
        payload.put("email", event.email().value());
        payload.put("role", event.role().name());
        insert(new Row(event.eventId(), UserRegisteredEvent.EVENT_TYPE, event.accountId(), event.occurredAt(), payload));
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void enqueue(AccountModerationEvent event) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("accountId", event.accountId().toString());
        payload.put("reason", AccountModerationEvent.REASON);
        insert(new Row(event.eventId(), event.eventType(), event.accountId(), event.occurredAt(), payload));
    }

    private void insert(Row row) {
        jdbc.sql(INSERT)
                .param("id", row.eventId())
                .param("aggregateType", UserRegisteredEvent.AGGREGATE_TYPE)
                .param("aggregateId", row.accountId().toString())
                .param("eventType", row.eventType())
                .param("payload", mapper.writeValueAsString(envelope(row)))
                .update();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public List<OutboxMessage> lockPendingBatch(int limit) {
        return jdbc.sql(LOCK_PENDING)
                .param("limit", limit)
                .query((rs, row) -> new OutboxMessage(
                        rs.getObject("id", UUID.class),
                        rs.getString("event_type"),
                        rs.getString("payload"),
                        rs.getInt("attempts")))
                .list();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void markPublished(UUID id, Instant publishedAt) {
        jdbc.sql(MARK_PUBLISHED)
                .param("id", id)
                .param("publishedAt", java.sql.Timestamp.from(publishedAt))
                .update();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void recordFailedAttempt(UUID id) {
        jdbc.sql(RECORD_FAILURE).param("id", id).update();
    }

    /** The exact envelope of Catalogo-Eventos-AMQP-RabbitMQ.md, which ms-plan and ms-profile consume. */
    private static Map<String, Object> envelope(Row row) {
        Map<String, Object> envelope = new LinkedHashMap<>();
        envelope.put("eventId", row.eventId().toString());
        envelope.put("eventType", row.eventType());
        envelope.put("aggregateId", row.accountId().toString());
        envelope.put("occurredAt", row.occurredAt().truncatedTo(ChronoUnit.MILLIS).toString());
        envelope.put("payload", row.payload());
        return envelope;
    }

    /** One outbox row before serialisation: the envelope fields plus the event-specific payload. */
    private record Row(
            UUID eventId, String eventType, AccountId accountId, Instant occurredAt, Map<String, Object> payload) {
    }
}
