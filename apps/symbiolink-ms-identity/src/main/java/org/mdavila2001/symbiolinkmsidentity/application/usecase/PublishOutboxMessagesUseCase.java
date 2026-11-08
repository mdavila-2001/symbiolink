package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.time.Clock;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RelaySettings;
import org.mdavila2001.symbiolinkmsidentity.application.port.EventPublisher;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EventPublishFailedException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional-outbox relay. Rows stay locked (SKIP LOCKED) while they are published, so several relays never
 * send the same row; a crash between publish and commit re-sends it (at-least-once), which consumers absorb
 * with their inbox. A failure stops the batch to keep order and to avoid waiting on a dead broker once per row.
 */
@Service
public class PublishOutboxMessagesUseCase {

    private static final Logger LOGGER = LoggerFactory.getLogger(PublishOutboxMessagesUseCase.class);

    private final OutboxRepository outbox;
    private final EventPublisher publisher;
    private final RelaySettings settings;
    private final Clock clock;

    public PublishOutboxMessagesUseCase(
            OutboxRepository outbox, EventPublisher publisher, RelaySettings settings, Clock clock) {
        this.outbox = outbox;
        this.publisher = publisher;
        this.settings = settings;
        this.clock = clock;
    }

    /** @return how many messages were published and marked as such */
    @Transactional
    public int publishPendingBatch() {
        int published = 0;
        for (OutboxMessage message : outbox.lockPendingBatch(settings.batchSize())) {
            if (!tryPublish(message)) {
                break;
            }
            published++;
        }
        return published;
    }

    private boolean tryPublish(OutboxMessage message) {
        try {
            publisher.publish(message);
            outbox.markPublished(message.id(), clock.instant());
            return true;
        } catch (EventPublishFailedException failure) {
            LOGGER.warn("Outbox message {} ({}) was not published: {}", message.id(), message.eventType(),
                    failure.getMessage());
            outbox.recordFailedAttempt(message.id());
            return false;
        }
    }
}
