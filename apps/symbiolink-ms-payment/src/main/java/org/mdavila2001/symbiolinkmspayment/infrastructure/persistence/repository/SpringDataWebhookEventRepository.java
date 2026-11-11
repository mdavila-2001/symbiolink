package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.WebhookEventJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataWebhookEventRepository extends JpaRepository<WebhookEventJpaEntity, UUID> {

    Optional<WebhookEventJpaEntity> findByProviderAndProviderEventId(String provider, String providerEventId);

    /**
     * Atomic idempotent insert. A check-then-insert with a caught constraint violation would leave the surrounding
     * transaction aborted in Postgres; ON CONFLICT DO NOTHING never raises, so it composes with one.
     */
    @Modifying
    @Query(value = """
            INSERT INTO payments_infra.webhook_events
                (id, provider, provider_event_id, event_type, payload, received_at)
            VALUES (:id, :provider, :eventId, :eventType, CAST(:payload AS jsonb), :receivedAt)
            ON CONFLICT (provider, provider_event_id) DO NOTHING
            """, nativeQuery = true)
    int insertIgnoringDuplicate(
            @Param("id") UUID id,
            @Param("provider") String provider,
            @Param("eventId") String eventId,
            @Param("eventType") String eventType,
            @Param("payload") String payload,
            @Param("receivedAt") Instant receivedAt);
}

