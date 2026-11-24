package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.PaymentErrorLogJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataPaymentErrorLogRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaPaymentErrorLogRepositoryAdapter implements PaymentErrorLogRepository {

    private final SpringDataPaymentErrorLogRepository repository;

    public JpaPaymentErrorLogRepositoryAdapter(SpringDataPaymentErrorLogRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public PaymentErrorLog save(PaymentErrorLog log) {
        PaymentErrorLogJpaEntity saved = repository.saveAndFlush(toEntity(log));
        return toDomain(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public PagedResult<PaymentErrorLog> findAllFiltered(
            Optional<String> last4,
            Optional<String> errorCode,
            int page,
            int size) {
        Page<PaymentErrorLogJpaEntity> result = repository.findFiltered(
                last4.orElse(null),
                errorCode.orElse(null),
                PageRequest.of(page, size));
        return new PagedResult<>(
                result.getContent().stream().map(JpaPaymentErrorLogRepositoryAdapter::toDomain).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    private static PaymentErrorLog toDomain(PaymentErrorLogJpaEntity entity) {
        return new PaymentErrorLog(
                entity.getId(),
                entity.getPaymentId(),
                entity.getAccountId(),
                entity.getCardFingerprint(),
                entity.getCardLast4(),
                CardBrand.valueOf(entity.getCardBrand()),
                entity.getErrorCode(),
                entity.getErrorMessage(),
                entity.getCreatedAt());
    }

    private static PaymentErrorLogJpaEntity toEntity(PaymentErrorLog log) {
        PaymentErrorLogJpaEntity entity = new PaymentErrorLogJpaEntity();
        entity.setId(log.id());
        entity.setPaymentId(log.paymentId());
        entity.setAccountId(log.accountId());
        entity.setCardFingerprint(log.cardFingerprint());
        entity.setCardLast4(log.cardLast4());
        entity.setCardBrand(log.cardBrand().name());
        entity.setErrorCode(log.errorCode());
        entity.setErrorMessage(log.errorMessage());
        entity.setCreatedAt(log.createdAt());
        return entity;
    }
}
