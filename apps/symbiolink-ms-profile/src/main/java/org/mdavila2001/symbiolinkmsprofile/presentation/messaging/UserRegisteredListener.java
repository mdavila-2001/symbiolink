package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import org.mdavila2001.symbiolinkmsprofile.application.dto.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.ProvisionEntitlementsUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class UserRegisteredListener {

    private static final Logger LOGGER = LoggerFactory.getLogger(UserRegisteredListener.class);
    private static final String INVALID_PAYLOAD_MESSAGE =
            "Rejected identity.user.registered message: missing eventId or accountId.";

    private final ProvisionEntitlementsUseCase provisionEntitlementsUseCase;

    public UserRegisteredListener(ProvisionEntitlementsUseCase provisionEntitlementsUseCase) {
        this.provisionEntitlementsUseCase = provisionEntitlementsUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.user-registered}")
    public void onUserRegistered(UserRegisteredEvent event) {
        if (event == null || !event.hasRequiredIdentifiers()) {
            LOGGER.warn(INVALID_PAYLOAD_MESSAGE);
            throw new AmqpRejectAndDontRequeueException(INVALID_PAYLOAD_MESSAGE);
        }
        provisionEntitlementsUseCase.execute(event);
        LOGGER.info(
                "Processed user-registered event {} for account {}",
                event.eventId(),
                event.accountId().orElseThrow());
    }
}
