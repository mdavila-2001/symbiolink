package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.domain.event.AccountModerationEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.event.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;

public interface OutboxRepository {

    /** Must run inside the caller's transaction: that is what makes the outbox transactional. */
    void enqueue(UserRegisteredEvent event);

    /** Must run inside the caller's transaction, like the registration event. */
    void enqueue(AccountModerationEvent event);

    /** Oldest pending rows, locked with SKIP LOCKED so several relays never publish the same one. */
    List<OutboxMessage> lockPendingBatch(int limit);

    void markPublished(UUID id, Instant publishedAt);

    void recordFailedAttempt(UUID id);
}
