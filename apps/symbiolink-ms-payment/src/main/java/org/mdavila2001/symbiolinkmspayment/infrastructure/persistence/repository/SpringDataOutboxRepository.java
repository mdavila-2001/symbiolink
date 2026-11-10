package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.OutboxMessageJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataOutboxRepository extends JpaRepository<OutboxMessageJpaEntity, UUID> {

    @Query("SELECT m FROM OutboxMessageJpaEntity m WHERE m.publishedAt IS NULL ORDER BY m.createdAt ASC")
    List<OutboxMessageJpaEntity> findPending(Pageable pageable);
}

