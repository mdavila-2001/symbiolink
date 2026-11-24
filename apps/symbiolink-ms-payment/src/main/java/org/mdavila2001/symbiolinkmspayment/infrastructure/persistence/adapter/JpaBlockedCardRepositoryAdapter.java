package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.adapter;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.PagedResult;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.entity.BlockedCardJpaEntity;
import org.mdavila2001.symbiolinkmspayment.infrastructure.persistence.repository.SpringDataBlockedCardRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class JpaBlockedCardRepositoryAdapter implements BlockedCardRepository {

    private final SpringDataBlockedCardRepository repository;

    public JpaBlockedCardRepositoryAdapter(SpringDataBlockedCardRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public Optional<BlockedCard> findByFingerprintForUpdate(String fingerprint) {
        return repository.findByFingerprintForUpdate(fingerprint).map(JpaBlockedCardRepositoryAdapter::toDomain);
    }

    @Override
    @Transactional
    public Optional<BlockedCard> findByIdForUpdate(UUID id) {
        return repository.findByIdForUpdate(id).map(JpaBlockedCardRepositoryAdapter::toDomain);
    }

    @Override
    @Transactional(readOnly = true)
    public PagedResult<BlockedCard> findAllFiltered(
            Optional<BlockedCardStatus> status,
            Optional<String> last4,
            int page,
            int size) {
        Page<BlockedCardJpaEntity> result = repository.findFiltered(
                status.map(Enum::name).orElse(null),
                last4.orElse(null),
                PageRequest.of(page, size));
        return new PagedResult<>(
                result.getContent().stream().map(JpaBlockedCardRepositoryAdapter::toDomain).toList(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages());
    }

    @Override
    @Transactional
    public BlockedCard save(BlockedCard card) {
        BlockedCardJpaEntity saved = repository.saveAndFlush(toEntity(card));
        return toDomain(saved);
    }

    private static BlockedCard toDomain(BlockedCardJpaEntity entity) {
        return new BlockedCard(
                entity.getId(),
                entity.getCardFingerprint(),
                entity.getCardLast4(),
                CardBrand.valueOf(entity.getCardBrand()),
                BlockedCardStatus.valueOf(entity.getStatus()),
                entity.getReasonCode(),
                entity.getReasonMessage(),
                entity.getFailedAttempts(),
                entity.getBlockedAt(),
                entity.getUnblockedAt(),
                entity.getUnblockedByAdminId(),
                entity.getUnblockReason(),
                entity.getUpdatedAt());
    }

    private static BlockedCardJpaEntity toEntity(BlockedCard card) {
        BlockedCardJpaEntity entity = new BlockedCardJpaEntity();
        entity.setId(card.id());
        entity.setCardFingerprint(card.cardFingerprint());
        entity.setCardLast4(card.cardLast4());
        entity.setCardBrand(card.cardBrand().name());
        entity.setStatus(card.status().name());
        entity.setReasonCode(card.reasonCode());
        entity.setReasonMessage(card.reasonMessage());
        entity.setFailedAttempts(card.failedAttempts());
        entity.setBlockedAt(card.blockedAt());
        entity.setUnblockedAt(card.unblockedAt());
        entity.setUnblockedByAdminId(card.unblockedByAdminId());
        entity.setUnblockReason(card.unblockReason());
        entity.setUpdatedAt(card.updatedAt());
        return entity;
    }
}
