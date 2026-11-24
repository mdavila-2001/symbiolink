package org.mdavila2001.symbiolinkmsprofile.application.port;

import java.util.Objects;

public record OutboxEventSpec(
        String aggregateType,
        String aggregateId,
        String eventType,
        Object payload) {

    public OutboxEventSpec {
        Objects.requireNonNull(aggregateType, "aggregateType must not be null");
        Objects.requireNonNull(aggregateId, "aggregateId must not be null");
        Objects.requireNonNull(eventType, "eventType must not be null");
        Objects.requireNonNull(payload, "payload must not be null");
    }
}
