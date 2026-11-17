package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Idempotent consumer record for {@code template.policy.changed} events.
 * Sprint 04 records consumption without mutating profiles or poisoning the DLQ;
 * Sprint 05 extends this flow to enforce free/premium transitions on profiles.
 */
@Service
public class AcknowledgeTemplatePolicyChangeUseCase {

    public static final String EVENT_TYPE = "template.policy.changed";

    private final ProcessedEventRepository processedEventRepository;

    public AcknowledgeTemplatePolicyChangeUseCase(ProcessedEventRepository processedEventRepository) {
        this.processedEventRepository =
                Objects.requireNonNull(processedEventRepository, "processedEventRepository");
    }

    @Transactional
    public boolean execute(UUID eventId, String templateId) {
        Objects.requireNonNull(eventId, "eventId must not be null");
        if (templateId == null || templateId.isBlank()) {
            throw new IllegalArgumentException("templateId must not be blank");
        }
        if (processedEventRepository.existsByEventId(eventId)) {
            return false;
        }
        processedEventRepository.markProcessed(eventId, EVENT_TYPE);
        return true;
    }
}
