package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record UserRegisteredEvent(
        UUID eventId,
        String eventType,
        Payload payload) {

    public record Payload(UUID accountId) {
    }

    public Optional<UUID> accountId() {
        if (payload == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(payload.accountId());
    }

    public boolean hasRequiredIdentifiers() {
        return eventId != null && accountId().isPresent();
    }
}
