package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.BlockedCardView;
import org.mdavila2001.symbiolinkmspayment.domain.exception.BlockedCardNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.springframework.transaction.annotation.Transactional;

public class UnblockCardUseCase {

    private final BlockedCardRepository blockedCardRepository;
    private final Clock clock;

    public UnblockCardUseCase(BlockedCardRepository blockedCardRepository, Clock clock) {
        this.blockedCardRepository = Objects.requireNonNull(blockedCardRepository);
        this.clock = Objects.requireNonNull(clock);
    }

    @Transactional
    public BlockedCardView execute(UUID blockedCardId, UUID adminAccountId, String reason) {
        BlockedCard card = blockedCardRepository.findByIdForUpdate(blockedCardId)
                .orElseThrow(() -> new BlockedCardNotFoundException(blockedCardId.toString()));
        card.unblock(adminAccountId, reason, clock.instant());
        BlockedCard saved = blockedCardRepository.save(card);
        return BlockedCardView.from(saved);
    }
}
