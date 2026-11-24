package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Objects;
import java.util.UUID;

/** A row of identity_infra.outbox_messages waiting to be relayed; payload is the full AMQP envelope. */
public record OutboxMessage(UUID id, String eventType, String payload, int attempts) {

    public OutboxMessage {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(eventType, "eventType");
        Objects.requireNonNull(payload, "payload");
    }
}
