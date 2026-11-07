package org.mdavila2001.symbiolinkmsidentity.infrastructure.messaging;

import org.mdavila2001.symbiolinkmsidentity.application.usecase.PublishOutboxMessagesUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** Polls the outbox. Off in tests (outbox.relay.enabled=false), which drive the use case directly. */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "outbox.relay.enabled", havingValue = "true")
public class OutboxRelayScheduler {

    private static final Logger LOGGER = LoggerFactory.getLogger(OutboxRelayScheduler.class);

    private final PublishOutboxMessagesUseCase relay;

    public OutboxRelayScheduler(PublishOutboxMessagesUseCase relay) {
        this.relay = relay;
    }

    @Scheduled(fixedDelayString = "${outbox.relay.fixed-delay}")
    public void relayPendingMessages() {
        try {
            int published = relay.publishPendingBatch();
            if (published > 0) {
                LOGGER.info("Relayed {} outbox message(s)", published);
            }
        } catch (RuntimeException failure) {
            LOGGER.error("Outbox relay run failed; it will retry on the next tick", failure);
        }
    }
}
