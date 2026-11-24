package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentJpaEntity;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpringDataPaymentRepository extends JpaRepository<PaymentJpaEntity, UUID> {

    Optional<PaymentJpaEntity> findByIdAndAccountId(UUID id, UUID accountId);

    Optional<PaymentJpaEntity> findFirstByAccountIdOrderByCreatedAtDescIdDesc(UUID accountId);

    Optional<PaymentJpaEntity> findFirstByAccountIdAndStatusOrderByCreatedAtDescIdDesc(
            UUID accountId, String status);

    Optional<PaymentJpaEntity> findByAccountIdAndIdempotencyKey(UUID accountId, String idempotencyKey);

    Optional<PaymentJpaEntity> findByProviderAndProviderSessionId(String provider, String providerSessionId);

    List<PaymentJpaEntity> findByStatusAndCreatedAtBeforeOrderByCreatedAtAsc(
            String status, Instant cutoff, Pageable pageable);

    @Query("SELECT p FROM PaymentJpaEntity p WHERE p.accountId = :accountId AND p.planCode = :planCode AND p.status = 'PENDING'")
    Optional<PaymentJpaEntity> findPendingByAccountAndPlan(
            @Param("accountId") UUID accountId,
            @Param("planCode") String planCode);
}

