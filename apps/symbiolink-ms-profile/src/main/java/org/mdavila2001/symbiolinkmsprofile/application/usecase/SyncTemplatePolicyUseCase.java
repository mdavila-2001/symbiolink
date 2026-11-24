package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.TemplatePolicy;
import org.mdavila2001.symbiolinkmsprofile.domain.port.TemplatePolicyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotent consumer that updates the local template policy projection when
 * {@code template.policy.changed} events arrive, ignoring stale older versions.
 */
@Service
public class SyncTemplatePolicyUseCase {

    public static final String EVENT_TYPE = "template.policy.changed";

    private final ProcessedEventRepository processedEventRepository;
    private final TemplatePolicyRepository templatePolicyRepository;

    public SyncTemplatePolicyUseCase(
            ProcessedEventRepository processedEventRepository,
            TemplatePolicyRepository templatePolicyRepository) {
        this.processedEventRepository = processedEventRepository;
        this.templatePolicyRepository = templatePolicyRepository;
    }

    @Transactional
    public boolean execute(UUID eventId, TemplateDeactivatedEvent event) {
        if (eventId == null) {
            throw new IllegalArgumentException("eventId must not be null");
        }
        if (processedEventRepository.existsByEventId(eventId)) {
            return false;
        }
        upsertPolicyIfPresent(event);
        processedEventRepository.markProcessed(eventId, EVENT_TYPE);
        return true;
    }

    private void upsertPolicyIfPresent(TemplateDeactivatedEvent event) {
        if (event == null || !hasCompletePolicyPayload(event.payload())) {
            return;
        }
        String themeId = resolveThemeId(event);
        if (themeId.isBlank()) {
            return;
        }
        TemplateDeactivatedEvent.Payload payload = event.payload();
        templatePolicyRepository.upsertIfNewerVersion(new TemplatePolicy(
                themeId,
                Boolean.TRUE.equals(payload.isPremium()),
                Boolean.TRUE.equals(payload.active()),
                payload.version()));
    }

    private static boolean hasCompletePolicyPayload(TemplateDeactivatedEvent.Payload payload) {
        return payload != null
                && payload.isPremium() != null
                && payload.active() != null
                && payload.version() != null;
    }

    private static String resolveThemeId(TemplateDeactivatedEvent event) {
        String candidate = event.payload().templateId();
        if (candidate != null && !candidate.isBlank()) {
            return candidate.trim();
        }
        return event.aggregateId() == null ? "" : event.aggregateId().trim();
    }
}
