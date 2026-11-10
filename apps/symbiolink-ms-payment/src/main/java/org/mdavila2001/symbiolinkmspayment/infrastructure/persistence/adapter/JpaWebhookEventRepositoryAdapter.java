package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.WebhookEventJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataWebhookEventRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaWebhookEventRepositoryAdapter implements WebhookEventRepository {

    private final SpringDataWebhookEventRepository repository;

    public JpaWebhookEventRepositoryAdapter(SpringDataWebhookEventRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public boolean registerEvent(String provider, String providerEventId, String eventType, String payload) {
        if (repository.findByProviderAndProviderEventId(provider, providerEventId).isPresent()) {
            return false;
        }
        try {
            WebhookEventJpaEntity entity = new WebhookEventJpaEntity();
            entity.setId(UUID.randomUUID());
            entity.setProvider(provider);
            entity.setProviderEventId(providerEventId);
            entity.setEventType(eventType);
            entity.setPayload(payload);
            entity.setReceivedAt(Instant.now());
            repository.save(entity);
            return true;
        } catch (DataIntegrityViolationException e) {
            return false;
        }
    }

    @Override
    @Transactional
    public void markProcessed(String provider, String providerEventId) {
        repository.findByProviderAndProviderEventId(provider, providerEventId).ifPresent(event -> {
            event.setProcessedAt(Instant.now());
            repository.save(event);
        });
    }

    @Override
    @Transactional(readOnly = true)
    public boolean isProcessed(String provider, String providerEventId) {
        return repository.findByProviderAndProviderEventId(provider, providerEventId)
                .map(event -> event.getProcessedAt() != null)
                .orElse(false);
    }
}

