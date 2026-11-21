package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;

public record BlockedCardView(
        UUID id,
        String cardLast4,
        CardBrand cardBrand,
        BlockedCardStatus status,
        String reasonCode,
        String reasonMessage,
        int failedAttempts,
        Instant blockedAt,
        Instant unblockedAt,
        UUID unblockedByAdminId,
        String unblockReason,
        Instant updatedAt) {

    public static BlockedCardView from(BlockedCard card) {
        return new BlockedCardView(
                card.id(),
                card.cardLast4(),
                card.cardBrand(),
                card.status(),
                card.reasonCode(),
                card.reasonMessage(),
                card.failedAttempts(),
                card.blockedAt(),
                card.unblockedAt(),
                card.unblockedByAdminId(),
                card.unblockReason(),
                card.updatedAt());
    }
}
