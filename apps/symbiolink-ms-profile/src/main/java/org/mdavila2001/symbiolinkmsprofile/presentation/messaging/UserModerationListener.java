package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UserModerationEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ReactivateAccountProfilesUseCase;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SuspendAccountProfilesUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class UserModerationListener {

    private static final Logger LOGGER = LoggerFactory.getLogger(UserModerationListener.class);
    private static final String INVALID_PAYLOAD_MESSAGE =
            "Rejected user-moderation message: missing eventId, eventType, or accountId.";

    private final SuspendAccountProfilesUseCase suspendAccountProfilesUseCase;
    private final ReactivateAccountProfilesUseCase reactivateAccountProfilesUseCase;

    public UserModerationListener(
            SuspendAccountProfilesUseCase suspendAccountProfilesUseCase,
            ReactivateAccountProfilesUseCase reactivateAccountProfilesUseCase) {
        this.suspendAccountProfilesUseCase = suspendAccountProfilesUseCase;
        this.reactivateAccountProfilesUseCase = reactivateAccountProfilesUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.user-moderation:profile.user-moderation.queue}")
    public void onUserModeration(UserModerationEvent event) {
        if (event == null || !event.hasRequiredFields()) {
            LOGGER.warn(INVALID_PAYLOAD_MESSAGE);
            throw new AmqpRejectAndDontRequeueException(INVALID_PAYLOAD_MESSAGE);
        }
        UUID eventId = event.eventId();
        UUID accountId = event.accountId().orElseThrow();
        String eventType = event.eventType().trim();
        dispatchEvent(eventType, eventId, accountId);
        LOGGER.info("Processed {} event {} for account {}", eventType, eventId, accountId);
    }

    private void dispatchEvent(String eventType, UUID eventId, UUID accountId) {
        switch (eventType) {
            case SuspendAccountProfilesUseCase.EVENT_TYPE ->
                    suspendAccountProfilesUseCase.execute(eventId, accountId);
            case ReactivateAccountProfilesUseCase.EVENT_TYPE ->
                    reactivateAccountProfilesUseCase.execute(eventId, accountId);
            default -> throw new AmqpRejectAndDontRequeueException(
                    "Unsupported user-moderation eventType: " + eventType);
        }
    }
}
