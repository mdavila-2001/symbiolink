package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ResetDeactivatedTemplateUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SyncTemplatePolicyUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class TemplatePolicyListener {

    private static final Logger LOGGER = LoggerFactory.getLogger(TemplatePolicyListener.class);
    private static final String INVALID_PAYLOAD_MESSAGE =
            "Rejected template-policy message: missing eventId, eventType, or templateId.";

    private final ResetDeactivatedTemplateUseCase resetDeactivatedTemplateUseCase;
    private final SyncTemplatePolicyUseCase syncTemplatePolicyUseCase;

    public TemplatePolicyListener(
            ResetDeactivatedTemplateUseCase resetDeactivatedTemplateUseCase,
            SyncTemplatePolicyUseCase syncTemplatePolicyUseCase) {
        this.resetDeactivatedTemplateUseCase = resetDeactivatedTemplateUseCase;
        this.syncTemplatePolicyUseCase = syncTemplatePolicyUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.template-policy:profile.template-policy.queue}")
    public void onTemplatePolicyEvent(TemplateDeactivatedEvent event) {
        if (event == null || !event.hasRequiredFields()) {
            LOGGER.warn(INVALID_PAYLOAD_MESSAGE);
            throw new AmqpRejectAndDontRequeueException(INVALID_PAYLOAD_MESSAGE);
        }
        String eventType = event.eventType().trim();
        UUID eventId = event.eventId();
        String templateId = event.templateId().orElseThrow();
        if (ResetDeactivatedTemplateUseCase.EVENT_TYPE.equals(eventType)) {
            handleTemplateDeactivated(eventId, templateId, event);
            return;
        }
        if (SyncTemplatePolicyUseCase.EVENT_TYPE.equals(eventType)) {
            handleTemplatePolicyChanged(eventId, templateId, event);
            return;
        }
        throw new AmqpRejectAndDontRequeueException("Unsupported template-policy eventType: " + eventType);
    }

    private void handleTemplateDeactivated(UUID eventId, String templateId, TemplateDeactivatedEvent event) {
        int updated = executeOrReject(eventId, () -> resetDeactivatedTemplateUseCase.execute(eventId, event));
        LOGGER.info(
                "Processed {} event {} for template {} (fallback: {}, version: {}, updated: {})",
                ResetDeactivatedTemplateUseCase.EVENT_TYPE,
                eventId,
                templateId,
                event.resolvedFallbackThemeId(),
                event.deactivationVersion(),
                updated);
    }

    private void handleTemplatePolicyChanged(
            UUID eventId, String templateId, TemplateDeactivatedEvent event) {
        boolean recorded = executeOrReject(
                eventId, () -> syncTemplatePolicyUseCase.execute(eventId, event));
        LOGGER.info(
                "Processed {} event {} for template {} (newlyRecorded: {})",
                SyncTemplatePolicyUseCase.EVENT_TYPE,
                eventId,
                templateId,
                recorded);
    }

    private <T> T executeOrReject(UUID eventId, java.util.function.Supplier<T> action) {
        try {
            return action.get();
        } catch (IllegalArgumentException ex) {
            LOGGER.warn("Rejected template-policy event {}: {}", eventId, ex.getMessage());
            throw new AmqpRejectAndDontRequeueException(ex.getMessage(), ex);
        }
    }
}
