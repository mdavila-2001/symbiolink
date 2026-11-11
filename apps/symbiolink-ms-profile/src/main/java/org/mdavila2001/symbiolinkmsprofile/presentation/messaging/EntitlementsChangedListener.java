package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import org.mdavila2001.symbiolinkmsprofile.application.dto.EntitlementsChangedEvent;
import org.mdavila2001.symbiolinkmsprofile.application.usecase.SyncEntitlementsUseCase;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Component
public class EntitlementsChangedListener {

    private final SyncEntitlementsUseCase syncEntitlementsUseCase;

    public EntitlementsChangedListener(SyncEntitlementsUseCase syncEntitlementsUseCase) {
        this.syncEntitlementsUseCase = syncEntitlementsUseCase;
    }

    @RabbitListener(queues = "${rabbitmq.queue.entitlements-changed:profile.entitlements-changed.queue}")
    public void onEntitlementsChanged(EntitlementsChangedEvent event) {
        syncEntitlementsUseCase.execute(
                event.accountId(),
                event.maxProfiles(),
                event.maxActiveLinks());
    }
}
