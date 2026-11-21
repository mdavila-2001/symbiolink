package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.EntitlementsChangedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SyncEntitlementsUseCase;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class EntitlementsChangedListener {

    private static final Logger LOGGER = LoggerFactory.getLogger(EntitlementsChangedListener.class);
    private static final String INVALID_PAYLOAD_MESSAGE =
            "Rejected plan.entitlements.changed message: missing eventId, accountId, or quotas.";

    private final SyncEntitlementsUseCase syncEntitlementsUseCase;

    public EntitlementsChangedListener(SyncEntitlementsUseCase syncEntitlementsUseCase) {
        this.syncEntitlementsUseCase = syncEntitlementsUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.entitlements-changed:profile.entitlements-changed.queue}")
    public void onEntitlementsChanged(EntitlementsChangedEvent event) {
        if (event == null || !event.hasRequiredIdentifiers()) {
            LOGGER.warn(INVALID_PAYLOAD_MESSAGE);
            throw new AmqpRejectAndDontRequeueException(INVALID_PAYLOAD_MESSAGE);
        }
        UUID eventId = event.resolvedEventId().orElseThrow();
        UUID accountId = event.resolvedAccountId().orElseThrow();
        Entitlements entitlements = new Entitlements(
                new AccountId(accountId),
                event.resolvedTier(),
                event.resolvedMaxProfiles().orElseThrow(),
                event.resolvedMaxActiveLinks().orElseThrow(),
                event.resolvedPremiumTemplates(),
                event.resolvedRemoveBranding(),
                event.resolvedScheduledLinks(),
                event.resolvedAdvancedAnalytics(),
                event.resolvedMaxCustomTemplates());
        syncEntitlementsUseCase.execute(eventId, entitlements);
        LOGGER.info("Processed entitlements-changed event {} for account {}", eventId, accountId);
    }
}
