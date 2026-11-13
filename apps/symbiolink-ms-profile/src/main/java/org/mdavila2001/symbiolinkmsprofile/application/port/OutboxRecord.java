package org.mdavila2001.symbiolinkmsprofile.application.port;

public record OutboxRecord(
        String aggregateType,
        String aggregateId,
        String eventType,
        String payloadJson) {
}
