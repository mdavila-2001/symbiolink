package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Expires checkouts nobody finished. Without it a PENDING payment lives forever and, because only one
 * PENDING per account and plan is allowed, the account could never start that checkout again.
 */
public class ExpirePendingPaymentsUseCase {

    private static final int BATCH_SIZE = 100;

    private final PaymentRepository paymentRepository;
    private final Duration pendingTtl;
    private final Clock clock;

    public ExpirePendingPaymentsUseCase(PaymentRepository paymentRepository, Duration pendingTtl, Clock clock) {
        this.paymentRepository = paymentRepository;
        this.pendingTtl = pendingTtl;
        this.clock = clock;
    }

    /** Returns how many payments were expired. A confirmation racing with this loses or wins by @Version. */
    @Transactional
    public int execute() {
        Instant cutoff = clock.instant().minus(pendingTtl);
        List<Payment> stale = paymentRepository.findPendingCreatedBefore(cutoff, BATCH_SIZE);
        stale.forEach(this::expire);
        return stale.size();
    }

    private void expire(Payment payment) {
        payment.markExpired();
        paymentRepository.save(payment);
    }
}
