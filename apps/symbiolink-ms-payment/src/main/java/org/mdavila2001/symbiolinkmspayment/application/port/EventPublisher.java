package org.mdavila2001.symbiolinkmspayment.application.port;

import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;

public interface EventPublisher {

    /**
     * Returns only once the broker has confirmed the message and routed it to at least one queue.
     *
     * @throws org.mdavila2001.symbiolinkmspayment.domain.exception.EventPublishFailedException otherwise
     */
    void publish(OutboxMessage message);
}
