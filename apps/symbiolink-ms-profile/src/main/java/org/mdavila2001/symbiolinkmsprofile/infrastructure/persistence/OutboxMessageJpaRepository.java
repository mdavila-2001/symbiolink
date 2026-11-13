package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OutboxMessageJpaRepository extends JpaRepository<OutboxMessageJpaEntity, UUID> {

    @Query(
            value = """
                    SELECT * FROM profile_infra.outbox_messages
                    WHERE published_at IS NULL AND attempts < :maxAttempts
                    ORDER BY created_at ASC
                    LIMIT :batchSize
                    FOR UPDATE SKIP LOCKED
                    """,
            nativeQuery = true)
    List<OutboxMessageJpaEntity> lockPendingBatch(
            @Param("maxAttempts") int maxAttempts,
            @Param("batchSize") int batchSize);
}
