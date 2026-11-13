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

    private static final String DEFAULT_TIER = "BASICO";

    public record Payload(
            UUID accountId,
            String tier,
            Integer maxProfiles,
            Integer maxActiveLinks) {
    }

    public EntitlementsChangedEvent(UUID accountId, String tier, int maxProfiles, int maxActiveLinks) {
        this(null, null, null, null, null, accountId, tier, maxProfiles, maxActiveLinks);
    }

    public boolean hasRequiredIdentifiers() {
        return resolvedEventId().isPresent()
                && resolvedAccountId().isPresent()
                && resolvedMaxProfiles().isPresent()
                && resolvedMaxActiveLinks().isPresent();
    }

    public Optional<UUID> resolvedEventId() {
        return Optional.ofNullable(eventId);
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
        return tier != null ? tier : DEFAULT_TIER;
    }

    public Optional<Integer> resolvedMaxProfiles() {
        if (payload != null) {
            return Optional.ofNullable(payload.maxProfiles());
        }
        return Optional.ofNullable(maxProfiles);
    }

    public Optional<Integer> resolvedMaxActiveLinks() {
        if (payload != null) {
            return Optional.ofNullable(payload.maxActiveLinks());
        }
        return Optional.ofNullable(maxActiveLinks);
    }
}
