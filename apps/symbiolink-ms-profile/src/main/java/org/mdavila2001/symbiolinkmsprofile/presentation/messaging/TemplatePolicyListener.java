package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.TemplateDeactivatedEvent;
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

    public TemplatePolicyListener(ResetDeactivatedTemplateUseCase resetDeactivatedTemplateUseCase) {
        this.resetDeactivatedTemplateUseCase = resetDeactivatedTemplateUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.template-policy:profile.template-policy.queue}")
    public void onTemplatePolicyEvent(TemplateDeactivatedEvent event) {
        if (event == null || !event.hasRequiredFields()) {
            LOGGER.warn(INVALID_PAYLOAD_MESSAGE);
            throw new AmqpRejectAndDontRequeueException(INVALID_PAYLOAD_MESSAGE);
        }
        String eventType = event.eventType().trim();
        if (!ResetDeactivatedTemplateUseCase.EVENT_TYPE.equals(eventType)) {
            throw new AmqpRejectAndDontRequeueException(
                    "Unsupported template-policy eventType: " + eventType);
        }
        UUID eventId = event.eventId();
        String templateId = event.templateId().orElseThrow();
        String fallbackThemeId = event.resolvedFallbackThemeId();
        int updated;
        try {
            updated = resetDeactivatedTemplateUseCase.execute(eventId, templateId, fallbackThemeId);
        } catch (IllegalArgumentException ex) {
            LOGGER.warn("Rejected template-policy event {}: {}", eventId, ex.getMessage());
            throw new AmqpRejectAndDontRequeueException(ex.getMessage(), ex);
        }
        LOGGER.info(
                "Processed {} event {} for template {} (fallback: {}, updated: {})",
                eventType, eventId, templateId, fallbackThemeId, updated);
    }
}
