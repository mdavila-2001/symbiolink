package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import java.util.OptionalLong;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.port.ProfileRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ResetDeactivatedTemplateUseCase {

    public static final String EVENT_TYPE = "template.deactivated";

    private final ProfileRepository profileRepository;
    private final ProcessedEventRepository processedEventRepository;
    private final TemplatePolicyRepository templatePolicyRepository;

    public ResetDeactivatedTemplateUseCase(
            ProfileRepository profileRepository,
            ProcessedEventRepository processedEventRepository,
            TemplatePolicyRepository templatePolicyRepository) {
        this.profileRepository = Objects.requireNonNull(profileRepository, "profileRepository");
        this.processedEventRepository = Objects.requireNonNull(processedEventRepository, "processedEventRepository");
        this.templatePolicyRepository = Objects.requireNonNull(templatePolicyRepository, "templatePolicyRepository");
    }

    /** Deactivation described by an event: its template, fallback theme and, when present, its version. */
    private record Deactivation(String templateId, String fallbackThemeId, OptionalLong version) {}

    @Transactional
    public int execute(UUID eventId, String deactivatedTemplateId, String fallbackThemeId) {
        return process(eventId, new Deactivation(deactivatedTemplateId, fallbackThemeId, OptionalLong.empty()));
    }

    @Transactional
    public int execute(UUID eventId, TemplateDeactivatedEvent event) {
        Objects.requireNonNull(event, "event must not be null");
        return process(
                eventId,
                new Deactivation(
                        event.templateId().orElse(null),
                        event.resolvedFallbackThemeId(),
                        event.deactivationVersion()));
    }

    private int process(UUID eventId, Deactivation deactivation) {
        Objects.requireNonNull(eventId, "eventId must not be null");
        String targetTemplateId = requireNonBlank(deactivation.templateId(), "templateId must not be blank");
        if (Profile.DEFAULT_THEME_ID.equalsIgnoreCase(targetTemplateId)) {
            throw new IllegalArgumentException(
                    "Cannot deactivate default fallback theme: " + Profile.DEFAULT_THEME_ID);
        }
        String resolvedFallback = normalizeFallback(targetTemplateId, deactivation.fallbackThemeId());
        if (processedEventRepository.existsByEventId(eventId)) {
            return 0;
        }
        int updated = markDeactivated(targetTemplateId, deactivation.version())
                ? reassignAffectedProfiles(targetTemplateId, resolvedFallback)
                : 0;
        processedEventRepository.markProcessed(eventId, EVENT_TYPE);
        return updated;
    }

    /** A stale versioned event (the template was re-published since) must not reset anyone's theme. */
    private boolean markDeactivated(String templateId, OptionalLong version) {
        if (version.isEmpty()) {
            templatePolicyRepository.markDeactivated(templateId);
            return true;
        }
        return templatePolicyRepository.markDeactivatedIfNewer(templateId, version.getAsLong());
    }

    private int reassignAffectedProfiles(String templateId, String fallbackThemeId) {
        int updatedActive = profileRepository.reassignActiveTheme(templateId, fallbackThemeId);
        int updatedInactive = profileRepository.reassignInactiveTheme(templateId, fallbackThemeId);
        return updatedActive + updatedInactive;
    }

    private static String requireNonBlank(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return value.trim();
    }

    private static String normalizeFallback(String targetTemplateId, String fallbackThemeId) {
        if (fallbackThemeId == null || fallbackThemeId.isBlank()) {
            return Profile.DEFAULT_THEME_ID;
        }
        String trimmed = fallbackThemeId.trim();
        if (trimmed.equalsIgnoreCase(targetTemplateId)) {
            return Profile.DEFAULT_THEME_ID;
        }
        return trimmed;
    }
}
