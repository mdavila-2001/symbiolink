package org.mdavila2001.symbiolinkmspayment.domain.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;

public interface PaymentRepository {

    Optional<Payment> findById(UUID id);

    Optional<Payment> findByIdAndAccountId(UUID id, UUID accountId);

    Optional<Payment> findLatestByAccountId(UUID accountId);

    Optional<Payment> findLatestByAccountIdAndStatus(UUID accountId, PaymentStatus status);

    Optional<Payment> findByAccountIdAndIdempotencyKey(UUID accountId, String idempotencyKey);

    Optional<Payment> findByProviderSessionId(String provider, String sessionId);

    Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode);

    List<Payment> findPendingCreatedBefore(Instant cutoff, int limit);

    Payment save(Payment payment);
}

