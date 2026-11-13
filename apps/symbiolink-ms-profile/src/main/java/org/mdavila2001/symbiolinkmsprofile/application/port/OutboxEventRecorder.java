package org.mdavila2001.symbiolinkmsprofile.application.port;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Objects;
import org.springframework.stereotype.Component;

@Component
public class OutboxEventRecorder {

    private final ProfileOutboxService outboxService;
    private final ObjectMapper objectMapper;

    public OutboxEventRecorder(ProfileOutboxService outboxService, ObjectMapper objectMapper) {
        this.outboxService = Objects.requireNonNull(outboxService, "ProfileOutboxService must not be null");
        this.objectMapper = Objects.requireNonNull(objectMapper, "ObjectMapper must not be null");
    }

    public void record(OutboxEventSpec spec) {
        Objects.requireNonNull(spec, "OutboxEventSpec must not be null");
        String payloadJson = serializePayload(spec);
        outboxService.recordEvent(new OutboxRecord(
                spec.aggregateType(),
                spec.aggregateId(),
                spec.eventType(),
                payloadJson));
    }

    private String serializePayload(OutboxEventSpec spec) {
        try {
            return objectMapper.writeValueAsString(spec.payload());
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException(
                    "Failed to serialize outbox payload for " + spec.eventType(), ex);
        }
    }
}
