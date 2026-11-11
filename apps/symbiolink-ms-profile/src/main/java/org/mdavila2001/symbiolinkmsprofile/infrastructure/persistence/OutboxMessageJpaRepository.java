package org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OutboxMessageJpaRepository extends JpaRepository<OutboxMessageJpaEntity, UUID> {

    List<OutboxMessageJpaEntity> findByPublishedAtIsNullOrderByCreatedAtAsc();
}
