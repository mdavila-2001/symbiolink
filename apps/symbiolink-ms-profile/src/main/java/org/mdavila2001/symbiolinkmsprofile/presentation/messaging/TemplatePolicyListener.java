package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.AcknowledgeTemplatePolicyChangeUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ResetDeactivatedTemplateUseCase;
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
    private final AcknowledgeTemplatePolicyChangeUseCase acknowledgeTemplatePolicyChangeUseCase;

    public TemplatePolicyListener(
            ResetDeactivatedTemplateUseCase resetDeactivatedTemplateUseCase,
            AcknowledgeTemplatePolicyChangeUseCase acknowledgeTemplatePolicyChangeUseCase) {
        this.resetDeactivatedTemplateUseCase = resetDeactivatedTemplateUseCase;
        this.acknowledgeTemplatePolicyChangeUseCase = acknowledgeTemplatePolicyChangeUseCase;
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
            handleTemplateDeactivated(eventId, templateId, event.resolvedFallbackThemeId());
            return;
        }
        if (AcknowledgeTemplatePolicyChangeUseCase.EVENT_TYPE.equals(eventType)) {
            handleTemplatePolicyChanged(eventId, templateId);
            return;
        }
        throw new AmqpRejectAndDontRequeueException("Unsupported template-policy eventType: " + eventType);
    }

    private void handleTemplateDeactivated(UUID eventId, String templateId, String fallbackThemeId) {
        int updated = executeOrReject(
                eventId, () -> resetDeactivatedTemplateUseCase.execute(eventId, templateId, fallbackThemeId));
        LOGGER.info(
                "Processed {} event {} for template {} (fallback: {}, updated: {})",
                ResetDeactivatedTemplateUseCase.EVENT_TYPE,
                eventId,
                templateId,
                fallbackThemeId,
                updated);
    }

    private void handleTemplatePolicyChanged(UUID eventId, String templateId) {
        boolean recorded = executeOrReject(
                eventId, () -> acknowledgeTemplatePolicyChangeUseCase.execute(eventId, templateId));
        LOGGER.info(
                "Processed {} event {} for template {} (newlyRecorded: {})",
                AcknowledgeTemplatePolicyChangeUseCase.EVENT_TYPE,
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
