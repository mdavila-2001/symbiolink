package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;

public interface OutboxRepository {

    void save(OutboxMessage message);

    /** Oldest unpublished rows, locked with SKIP LOCKED until the surrounding transaction ends. */
    List<OutboxMessage> lockPendingBatch(int limit);

    void markPublished(UUID id, Instant publishedAt);

    void recordFailedAttempt(UUID id);
}
