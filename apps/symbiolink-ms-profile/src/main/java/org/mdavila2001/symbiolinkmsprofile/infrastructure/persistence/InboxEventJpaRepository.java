package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InboxEventJpaRepository extends JpaRepository<InboxEventJpaEntity, UUID> {

    @Modifying
    @Query(
            value = """
                    INSERT INTO profile_infra.inbox_events (event_id, event_type, processed_at)
                    VALUES (:eventId, :eventType, CURRENT_TIMESTAMP)
                    ON CONFLICT (event_id) DO NOTHING
                    """,
            nativeQuery = true)
    int insertIfAbsent(
            @Param("eventId") UUID eventId,
            @Param("eventType") String eventType);
}
