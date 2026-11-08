package org.mdavila2001.symbiolinkmsprofile.infrastructure.adapter;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.InboxEventJpaRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaProcessedEventRepositoryAdapter implements ProcessedEventRepository {

    private final InboxEventJpaRepository jpaRepository;

    public JpaProcessedEventRepositoryAdapter(InboxEventJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean existsByEventId(UUID eventId) {
        return jpaRepository.existsById(eventId);
    }

    @Override
    @Transactional
    public void markProcessed(UUID eventId, String eventType) {
        jpaRepository.insertIfAbsent(eventId, eventType);
    }
}
