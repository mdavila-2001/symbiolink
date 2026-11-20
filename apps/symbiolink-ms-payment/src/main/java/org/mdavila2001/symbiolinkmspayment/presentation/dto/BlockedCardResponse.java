package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.BlockedCardView;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;

public record BlockedCardResponse(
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

    public static BlockedCardResponse from(BlockedCardView view) {
        return new BlockedCardResponse(
                view.id(),
                view.cardLast4(),
                view.cardBrand(),
                view.status(),
                view.reasonCode(),
                view.reasonMessage(),
                view.failedAttempts(),
                view.blockedAt(),
                view.unblockedAt(),
                view.unblockedByAdminId(),
                view.unblockReason(),
                view.updatedAt());
    }
}
