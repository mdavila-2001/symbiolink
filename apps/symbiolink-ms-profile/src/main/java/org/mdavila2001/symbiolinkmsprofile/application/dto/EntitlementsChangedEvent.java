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
            Integer maxActiveLinks,
            Boolean premiumTemplates,
            Boolean removeBranding,
            Boolean scheduledLinks,
            Boolean advancedAnalytics,
            Integer maxCustomTemplates) {

        public Payload(UUID accountId, String tier, Integer maxProfiles, Integer maxActiveLinks) {
            this(accountId, tier, maxProfiles, maxActiveLinks, false, false, false, false, null);
        }

        public Payload(
                UUID accountId,
                String tier,
                Integer maxProfiles,
                Integer maxActiveLinks,
                Boolean premiumTemplates,
                Boolean removeBranding,
                Boolean scheduledLinks,
                Boolean advancedAnalytics) {
            this(
                    accountId,
                    tier,
                    maxProfiles,
                    maxActiveLinks,
                    premiumTemplates,
                    removeBranding,
                    scheduledLinks,
                    advancedAnalytics,
                    null);
        }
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

    public boolean resolvedPremiumTemplates() {
        return payload != null && Boolean.TRUE.equals(payload.premiumTemplates());
    }

    public boolean resolvedRemoveBranding() {
        return payload != null && Boolean.TRUE.equals(payload.removeBranding());
    }

    public boolean resolvedScheduledLinks() {
        return payload != null && Boolean.TRUE.equals(payload.scheduledLinks());
    }

    public boolean resolvedAdvancedAnalytics() {
        return payload != null && Boolean.TRUE.equals(payload.advancedAnalytics());
    }

    public int resolvedMaxCustomTemplates() {
        if (payload != null && payload.maxCustomTemplates() != null) {
            return payload.maxCustomTemplates();
        }
        return defaultMaxCustomTemplatesForTier();
    }

    /** Events published before the quota existed carry no value: a missing field must not wipe designs. */
    private int defaultMaxCustomTemplatesForTier() {
        return switch (resolvedTier().trim().toUpperCase(java.util.Locale.ROOT)) {
            case "PRO" -> 1;
            case "ULTRA", "ENTERPRISE" -> 5;
            default -> 0;
        };
    }
}
