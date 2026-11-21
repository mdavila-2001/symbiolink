package org.mdavila2001.symbiolinkmspayment.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.CardBrand;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;

public record PaymentErrorLogView(
        UUID id,
        UUID paymentId,
        UUID accountId,
        String cardLast4,
        CardBrand cardBrand,
        String errorCode,
        String errorMessage,
        Instant createdAt) {

    public static PaymentErrorLogView from(PaymentErrorLog log) {
        return new PaymentErrorLogView(
                log.id(),
                log.paymentId(),
                log.accountId(),
                log.cardLast4(),
                log.cardBrand(),
                log.errorCode(),
                log.errorMessage(),
                log.createdAt());
    }
}
