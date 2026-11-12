package org.mdavila2001.symbiolinkmsprofile.application.port;

public interface ProfileOutboxService {

    void recordEvent(OutboxRecord record);

    default void recordEvent(String aggregateType, String aggregateId, String eventType, String payloadJson) {
        recordEvent(new OutboxRecord(aggregateType, aggregateId, eventType, payloadJson));
    }
}
