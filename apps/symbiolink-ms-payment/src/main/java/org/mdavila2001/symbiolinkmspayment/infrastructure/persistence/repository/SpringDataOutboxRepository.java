package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.OutboxMessageJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataOutboxRepository extends JpaRepository<OutboxMessageJpaEntity, UUID> {

    @Query(value = """
            SELECT * FROM payments_infra.outbox_messages
            WHERE published_at IS NULL
            ORDER BY created_at ASC
            LIMIT :limit
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<OutboxMessageJpaEntity> lockPending(@Param("limit") int limit);

    @Modifying
    @Query("UPDATE OutboxMessageJpaEntity m SET m.publishedAt = :at, m.attempts = m.attempts + 1 WHERE m.id = :id")
    int markPublished(@Param("id") UUID id, @Param("at") Instant at);

    @Modifying
    @Query("UPDATE OutboxMessageJpaEntity m SET m.attempts = m.attempts + 1 WHERE m.id = :id")
    int recordFailedAttempt(@Param("id") UUID id);
}
