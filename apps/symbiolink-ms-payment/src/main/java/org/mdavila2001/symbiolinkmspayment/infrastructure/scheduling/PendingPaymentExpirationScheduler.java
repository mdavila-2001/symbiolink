package org.mdavila2001.symbiolinkmspayment.infrastructure.scheduling;

import org.mdavila2001.symbiolinkmspayment.application.usecase.ExpirePendingPaymentsUseCase;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "payment.expiration.enabled", havingValue = "true", matchIfMissing = true)
public class PendingPaymentExpirationScheduler {

    private static final Logger LOGGER = LoggerFactory.getLogger(PendingPaymentExpirationScheduler.class);

    private final ExpirePendingPaymentsUseCase expirePendingPayments;

    public PendingPaymentExpirationScheduler(ExpirePendingPaymentsUseCase expirePendingPayments) {
        this.expirePendingPayments = expirePendingPayments;
    }

    @Scheduled(fixedDelayString = "${payment.expiration.interval-ms:60000}")
    public void expireAbandonedCheckouts() {
        int expired = expirePendingPayments.execute();
        if (expired > 0) {
            LOGGER.info("Expired {} abandoned pending payment(s)", expired);
        }
    }
}
