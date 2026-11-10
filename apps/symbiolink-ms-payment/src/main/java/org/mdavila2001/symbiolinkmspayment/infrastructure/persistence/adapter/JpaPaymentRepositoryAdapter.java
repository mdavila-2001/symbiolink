package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.mapper.PaymentMapper;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataPaymentRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaPaymentRepositoryAdapter implements PaymentRepository {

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
    @Transactional
    public Payment save(Payment payment) {
        PaymentJpaEntity entity = PaymentMapper.toEntity(payment);
        PaymentJpaEntity saved = springDataRepository.save(entity);
        return PaymentMapper.toDomain(saved);
    }
}

