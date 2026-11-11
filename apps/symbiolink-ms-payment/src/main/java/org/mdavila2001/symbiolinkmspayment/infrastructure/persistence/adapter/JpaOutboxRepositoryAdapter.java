package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataOutboxRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaOutboxRepositoryAdapter implements OutboxRepository {

    private final SpringDataOutboxRepository repository;

    public JpaOutboxRepositoryAdapter(SpringDataOutboxRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public void save(OutboxMessage message) {
        OutboxMessageJpaEntity entity = new OutboxMessageJpaEntity();
        entity.setId(message.id());
        entity.setAggregateType(message.aggregateType());
        entity.setAggregateId(message.aggregateId());
        entity.setEventType(message.eventType());
        entity.setPayload(message.payload());
        entity.setAttempts(message.attempts());
        entity.setPublishedAt(message.publishedAt());
        entity.setCreatedAt(message.createdAt());
        repository.save(entity);
    }

    @Override
    @Transactional
    public List<OutboxMessage> lockPendingBatch(int limit) {
        return repository.lockPending(limit).stream()
                .map(e -> new OutboxMessage(
                        e.getId(),
                        e.getAggregateType(),
                        e.getAggregateId(),
                        e.getEventType(),
                        e.getPayload(),
                        e.getAttempts(),
                        e.getPublishedAt(),
                        e.getCreatedAt()))
                .toList();
    }

    @Override
    @Transactional
    public void markPublished(UUID id, Instant publishedAt) {
        repository.markPublished(id, publishedAt);
    }

    @Override
    @Transactional
    public void recordFailedAttempt(UUID id) {
        repository.recordFailedAttempt(id);
    }
}
