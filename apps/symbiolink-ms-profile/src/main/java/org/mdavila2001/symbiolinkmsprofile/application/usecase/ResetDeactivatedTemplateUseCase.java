package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import java.util.UUID;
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

    @Transactional
    public int execute(UUID eventId, String deactivatedTemplateId, String fallbackThemeId) {
        Objects.requireNonNull(eventId, "eventId must not be null");
        String targetTemplateId = requireNonBlank(deactivatedTemplateId, "templateId must not be blank");
        if (Profile.DEFAULT_THEME_ID.equalsIgnoreCase(targetTemplateId)) {
            throw new IllegalArgumentException(
                    "Cannot deactivate default fallback theme: " + Profile.DEFAULT_THEME_ID);
        }
        String resolvedFallback = normalizeFallback(targetTemplateId, fallbackThemeId);
        if (processedEventRepository.existsByEventId(eventId)) {
            return 0;
        }
        templatePolicyRepository.markDeactivated(targetTemplateId);
        int updatedActive = profileRepository.reassignActiveTheme(targetTemplateId, resolvedFallback);
        int updatedInactive = profileRepository.reassignInactiveTheme(targetTemplateId, resolvedFallback);
        processedEventRepository.markProcessed(eventId, EVENT_TYPE);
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
