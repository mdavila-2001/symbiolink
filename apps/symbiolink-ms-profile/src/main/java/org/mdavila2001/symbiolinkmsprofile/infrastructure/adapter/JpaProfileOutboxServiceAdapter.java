package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProfileOutboxService;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaRepository;
import org.springframework.stereotype.Component;

@Component
public class JpaProfileOutboxServiceAdapter implements ProfileOutboxService {

    private final OutboxMessageJpaRepository repository;

    public JpaProfileOutboxServiceAdapter(OutboxMessageJpaRepository repository) {
        this.repository = repository;
    }

    @Override
    public void recordEvent(String aggregateType, String aggregateId, String eventType, String payloadJson) {
        OutboxMessageJpaEntity entity = new OutboxMessageJpaEntity();
        entity.setId(UUID.randomUUID());
        entity.setAggregateType(aggregateType);
        entity.setAggregateId(aggregateId);
        entity.setEventType(eventType);
        entity.setPayload(payloadJson);
        entity.setAttempts(0);
        entity.setCreatedAt(Instant.now());
        repository.save(entity);
    }
}
