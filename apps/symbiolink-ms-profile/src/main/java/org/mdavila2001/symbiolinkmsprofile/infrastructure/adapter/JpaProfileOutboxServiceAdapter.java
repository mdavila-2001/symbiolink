package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.OutboxRecord;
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
    public void recordEvent(OutboxRecord record) {
        OutboxMessageJpaEntity entity = new OutboxMessageJpaEntity();
        entity.setId(UUID.randomUUID());
        entity.setAggregateType(record.aggregateType());
        entity.setAggregateId(record.aggregateId());
        entity.setEventType(record.eventType());
        entity.setPayload(record.payloadJson());
        entity.setAttempts(0);
        entity.setCreatedAt(Instant.now());
        repository.save(entity);
    }
}
