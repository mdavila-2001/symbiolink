package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.exception.DuplicatePendingPaymentException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.IdempotencyKeyConflictException;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.mapper.PaymentMapper;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataPaymentRepository;
import org.springframework.stereotype.Component;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaPaymentRepositoryAdapter implements PaymentRepository {

    private static final String ONE_PENDING_INDEX = "uk_payments_one_pending";
    private static final String IDEMPOTENCY_CONSTRAINT = "uk_payments_idempotency";

    private final SpringDataPaymentRepository springDataRepository;

    public JpaPaymentRepositoryAdapter(SpringDataPaymentRepository springDataRepository) {
        this.springDataRepository = springDataRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findById(UUID id) {
        return springDataRepository.findById(id).map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findByIdAndAccountId(UUID id, UUID accountId) {
        return springDataRepository.findByIdAndAccountId(id, accountId).map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findLatestByAccountId(UUID accountId) {
        return springDataRepository.findFirstByAccountIdOrderByCreatedAtDescIdDesc(accountId)
                .map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findLatestByAccountIdAndStatus(UUID accountId, PaymentStatus status) {
        return springDataRepository.findFirstByAccountIdAndStatusOrderByCreatedAtDescIdDesc(
                        accountId, status.name())
                .map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findByAccountIdAndIdempotencyKey(UUID accountId, String idempotencyKey) {
        return springDataRepository.findByAccountIdAndIdempotencyKey(accountId, idempotencyKey).map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findByProviderSessionId(String provider, String sessionId) {
        return springDataRepository.findByProviderAndProviderSessionId(provider, sessionId).map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Payment> findPendingByAccountAndPlan(UUID accountId, PlanCode planCode) {
        return springDataRepository.findPendingByAccountAndPlan(accountId, planCode.name()).map(PaymentMapper::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public List<Payment> findPendingCreatedBefore(Instant cutoff, int limit) {
        return springDataRepository
                .findByStatusAndCreatedAtBeforeOrderByCreatedAtAsc(
                        PaymentStatus.PENDING.name(), cutoff, PageRequest.of(0, limit))
                .stream()
                .map(PaymentMapper::toDomain)
                .toList();
    }

    @Override
    @Transactional
    public Payment save(Payment payment) {
        try {
            PaymentJpaEntity saved = springDataRepository.saveAndFlush(toEntity(payment));
            return PaymentMapper.toDomain(saved);
        } catch (DataIntegrityViolationException violation) {
            throw translate(payment, violation);
        }
    }

    /**
     * Spring Data treats an entity with a non-null @Version as already existing and merges it, which fails with a
     * stale-object error on a row that is not there yet. A brand-new payment therefore goes in without a version
     * (Hibernate starts it at 0); an existing one keeps the version it was loaded with, so a concurrent update loses.
     */
    private PaymentJpaEntity toEntity(Payment payment) {
        PaymentJpaEntity entity = PaymentMapper.toEntity(payment);
        if (!springDataRepository.existsById(payment.id())) {
            entity.setVersion(null);
        }
        return entity;
    }

    /** The DDL's unique constraints are the real guard against races; here they become domain errors. */
    private RuntimeException translate(Payment payment, DataIntegrityViolationException violation) {
        String message = String.valueOf(violation.getMostSpecificCause().getMessage());
        if (message.contains(ONE_PENDING_INDEX)) {
            return new DuplicatePendingPaymentException(payment.accountId(), payment.planCode());
        }
        if (message.contains(IDEMPOTENCY_CONSTRAINT)) {
            return new IdempotencyKeyConflictException(payment.accountId(), payment.idempotencyKey());
        }
        return violation;
    }
}
