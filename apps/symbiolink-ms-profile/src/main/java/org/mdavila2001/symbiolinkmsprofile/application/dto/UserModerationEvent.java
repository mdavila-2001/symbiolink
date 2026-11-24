package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

public record UserModerationEvent(
        UUID eventId,
        String eventType,
        UUID aggregateId,
        Instant occurredAt,
        Payload payload) {

    public record Payload(UUID accountId, String reason) {
    }

    public Optional<UUID> accountId() {
        if (payload == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(payload.accountId());
    }

    public boolean hasRequiredFields() {
        return eventId != null
                && eventType != null
                && !eventType.isBlank()
                && accountId().isPresent();
    }
}
