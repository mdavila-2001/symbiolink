package org.mdavila2001.symbiolinkmspayment.domain.exception;

/** The broker did not confirm the message, or no queue received it. The outbox row stays pending. */
public class EventPublishFailedException extends RuntimeException {

    public EventPublishFailedException(String reason) {
        super(reason);
    }
}
