package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.WebhookEventJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataWebhookEventRepository extends JpaRepository<WebhookEventJpaEntity, UUID> {

    Optional<WebhookEventJpaEntity> findByProviderAndProviderEventId(String provider, String providerEventId);
}

