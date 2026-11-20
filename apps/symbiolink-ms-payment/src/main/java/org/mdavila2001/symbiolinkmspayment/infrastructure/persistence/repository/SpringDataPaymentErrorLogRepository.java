package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentErrorLogJpaEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataPaymentErrorLogRepository extends JpaRepository<PaymentErrorLogJpaEntity, UUID> {

    @Query("""
            SELECT e FROM PaymentErrorLogJpaEntity e
            WHERE (:last4 IS NULL OR e.cardLast4 = :last4)
              AND (:errorCode IS NULL OR e.errorCode = :errorCode)
            ORDER BY e.createdAt DESC, e.id DESC
            """)
    Page<PaymentErrorLogJpaEntity> findFiltered(
            @Param("last4") String last4,
            @Param("errorCode") String errorCode,
            Pageable pageable);
}
