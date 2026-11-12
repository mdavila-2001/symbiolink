package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record EntitlementsChangedEvent(
        UUID eventId,
        String eventType,
        String aggregateId,
        String occurredAt,
        Payload payload,
        UUID accountId,
        String tier,
        Integer maxProfiles,
        Integer maxActiveLinks) {

    public record Payload(
            UUID accountId,
            String tier,
            int maxProfiles,
            int maxActiveLinks) {
    }

    public EntitlementsChangedEvent(UUID accountId, String tier, int maxProfiles, int maxActiveLinks) {
        this(null, null, null, null, null, accountId, tier, maxProfiles, maxActiveLinks);
    }

    public UUID resolvedEventId() {
        if (eventId != null) {
            return eventId;
        }
        return UUID.randomUUID();
    }

    public Optional<UUID> resolvedAccountId() {
        if (payload != null && payload.accountId() != null) {
            return Optional.of(payload.accountId());
        }
        return Optional.ofNullable(accountId);
    }

    public String resolvedTier() {
        if (payload != null && payload.tier() != null) {
            return payload.tier();
        }
        return tier != null ? tier : "BASICO";
    }

    public int resolvedMaxProfiles() {
        if (payload != null) {
            return payload.maxProfiles();
        }
        return maxProfiles != null ? maxProfiles : 1;
    }

    public int resolvedMaxActiveLinks() {
        if (payload != null) {
            return payload.maxActiveLinks();
        }
        return maxActiveLinks != null ? maxActiveLinks : 5;
    }
}
