package org.mdavila2001.symbiolinkmspayment.support;

import java.time.Instant;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;

public class InMemoryPaymentRepository implements PaymentRepository {

    protected final Map<UUID, Payment> storage = new HashMap<>();

    @Override
    public Optional<Payment> findById(UUID id) {
        return Optional.ofNullable(storage.get(id));
    }

    @Override
    public Optional<Payment> findByIdAndAccountId(UUID id, UUID accountId) {
        return findById(id).filter(p -> p.isOwnedBy(accountId));
    }

    @Override
    public Optional<Payment> findLatestByAccountId(UUID accountId) {
        return storage.values().stream()
                .filter(p -> p.isOwnedBy(accountId))
                .max(Comparator.comparing(Payment::createdAt).thenComparing(Payment::id));
    }

    @Override
    public Optional<Payment> findLatestByAccountIdAndStatus(UUID accountId, PaymentStatus status) {
        return storage.values().stream()
                .filter(p -> p.isOwnedBy(accountId) && p.status() == status)
                .max(Comparator.comparing(Payment::createdAt).thenComparing(Payment::id));
    }

    @Override
    public Optional<Payment> findByAccountIdAndIdempotencyKey(UUID accountId, String key) {
        return storage.values().stream()
                .filter(p -> p.isOwnedBy(accountId) && p.idempotencyKey().equals(key))
                .findFirst();
    }

    @Override
    public Optional<Payment> findByProviderSessionId(String provider, String sessionId) {
        return storage.values().stream()
                .filter(p -> p.provider().equals(provider) && sessionId.equals(p.providerSessionId()))
                .findFirst();
    }

    @Override
    public Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode) {
        return storage.values().stream()
                .filter(p -> p.isOwnedBy(accountId) && p.planCode() == planCode && p.status() == PaymentStatus.PENDING)
                .findFirst();
    }

    @Override
    public List<Payment> findPendingCreatedBefore(Instant cutoff, int limit) {
        return storage.values().stream()
                .filter(p -> p.status() == PaymentStatus.PENDING && p.createdAt().isBefore(cutoff))
                .limit(limit)
                .toList();
    }

    @Override
    public Payment save(Payment payment) {
        storage.put(payment.id(), payment);
        return payment;
    }
}
