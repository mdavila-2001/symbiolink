package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.BlockedCardJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataBlockedCardRepository extends JpaRepository<BlockedCardJpaEntity, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM BlockedCardJpaEntity c WHERE c.cardFingerprint = :fingerprint")
    Optional<BlockedCardJpaEntity> findByFingerprintForUpdate(@Param("fingerprint") String fingerprint);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM BlockedCardJpaEntity c WHERE c.id = :id")
    Optional<BlockedCardJpaEntity> findByIdForUpdate(@Param("id") UUID id);

    @Query("""
            SELECT c FROM BlockedCardJpaEntity c
            WHERE (:status IS NULL OR c.status = :status)
              AND (:last4 IS NULL OR c.cardLast4 = :last4)
            ORDER BY c.updatedAt DESC, c.id DESC
            """)
    Page<BlockedCardJpaEntity> findFiltered(
            @Param("status") String status,
            @Param("last4") String last4,
            Pageable pageable);
}
