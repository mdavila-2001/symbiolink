package org.mdavila2001.symbiolinkmspayment.domain.model;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public class OutboxMessage {

    private final UUID id;
    private final String aggregateType;
    private final String aggregateId;
    private final String eventType;
    private final String payload;
    private int attempts;
    private Instant publishedAt;
    private final Instant createdAt;

    public OutboxMessage(
            UUID id,
            String aggregateType,
            String aggregateId,
            String eventType,
            String payload,
            int attempts,
            Instant publishedAt,
            Instant createdAt) {
        this.id = Objects.requireNonNull(id, "id must not be null");
        this.aggregateType = Objects.requireNonNull(aggregateType, "aggregateType must not be null");
        this.aggregateId = Objects.requireNonNull(aggregateId, "aggregateId must not be null");
        this.eventType = Objects.requireNonNull(eventType, "eventType must not be null");
        this.payload = Objects.requireNonNull(payload, "payload must not be null");
        this.attempts = attempts;
        this.publishedAt = publishedAt;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt must not be null");
    }

    public static OutboxMessage create(String aggregateType, String aggregateId, String eventType, String payload) {
        return new OutboxMessage(
                UUID.randomUUID(),
                aggregateType,
                aggregateId,
                eventType,
                payload,
                0,
                null,
                Instant.now());
    }

    public UUID id() { return id; }
    public String aggregateType() { return aggregateType; }
    public String aggregateId() { return aggregateId; }
    public String eventType() { return eventType; }
    public String payload() { return payload; }
    public int attempts() { return attempts; }
    public Instant publishedAt() { return publishedAt; }
    public Instant createdAt() { return createdAt; }

    public void markPublished() {
        this.publishedAt = Instant.now();
    }

    public void incrementAttempts() {
        this.attempts++;
    }
}

