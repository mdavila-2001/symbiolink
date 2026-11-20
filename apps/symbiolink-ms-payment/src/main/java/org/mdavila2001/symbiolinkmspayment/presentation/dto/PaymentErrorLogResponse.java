package org.mdavila2001.symbiolinkmspayment.presentation.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentErrorLogView;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;

public record PaymentErrorLogResponse(
        UUID id,
        UUID paymentId,
        UUID accountId,
        String cardLast4,
        CardBrand cardBrand,
        String errorCode,
        String errorMessage,
        Instant createdAt) {

    public static PaymentErrorLogResponse from(PaymentErrorLogView view) {
        return new PaymentErrorLogResponse(
                view.id(),
                view.paymentId(),
                view.accountId(),
                view.cardLast4(),
                view.cardBrand(),
                view.errorCode(),
                view.errorMessage(),
                view.createdAt());
    }
}
