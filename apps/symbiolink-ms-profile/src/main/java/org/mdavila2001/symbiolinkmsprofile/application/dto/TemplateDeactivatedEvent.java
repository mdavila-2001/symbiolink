package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.Optional;
import java.util.OptionalLong;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;

@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public record TemplateDeactivatedEvent(
        UUID eventId,
        String eventType,
        String aggregateId,
        Instant occurredAt,
        Payload payload) {

    @com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
    public record Payload(
            String templateId,
            String fallbackThemeId,
            Boolean isPremium,
            Boolean active,
            Long version) {

        public Payload(String templateId, String fallbackThemeId) {
            this(templateId, fallbackThemeId, null, null, null);
        }
    }

    public Optional<String> templateId() {
        if (payload == null || payload.templateId() == null || payload.templateId().isBlank()) {
            return Optional.empty();
        }
        return Optional.of(payload.templateId().trim());
    }

    /** Version of the template after it was deactivated; absent in events from older producers. */
    public OptionalLong deactivationVersion() {
        if (payload == null || payload.version() == null) {
            return OptionalLong.empty();
        }
        return OptionalLong.of(payload.version());
    }

    public String resolvedFallbackThemeId() {
        if (payload == null || payload.fallbackThemeId() == null || payload.fallbackThemeId().isBlank()) {
            return Profile.DEFAULT_THEME_ID;
        }
        return payload.fallbackThemeId().trim();
    }

    public boolean hasRequiredFields() {
        return eventId != null
                && eventType != null
                && !eventType.isBlank()
                && templateId().isPresent();
    }
}
