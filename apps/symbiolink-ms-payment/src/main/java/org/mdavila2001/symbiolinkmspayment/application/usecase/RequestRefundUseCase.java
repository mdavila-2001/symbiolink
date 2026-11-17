package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.time.Duration;
import java.util.Objects;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.RequestRefundCommand;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Authenticated refund use case (US-17): 100% within the full-refund window (48h by default), prorated over 30 days
 * afterwards, anti-IDOR by (paymentId, accountId), and atomic outbox emission of payment.refunded.
 */
public class RequestRefundUseCase {

    private static final Duration DEFAULT_FULL_REFUND_WINDOW = Duration.ofHours(48);

    private final PaymentRepository paymentRepository;
    private final PaymentOutcomeRecorder outcomeRecorder;
    private final Duration fullRefundWindow;
    private final Clock clock;

    public RequestRefundUseCase(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            Clock clock) {
        this(paymentRepository, outcomeRecorder, DEFAULT_FULL_REFUND_WINDOW, clock);
    }

    public RequestRefundUseCase(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            Duration fullRefundWindow,
            Clock clock) {
        this.paymentRepository = Objects.requireNonNull(paymentRepository, "paymentRepository must not be null");
        this.outcomeRecorder = Objects.requireNonNull(outcomeRecorder, "outcomeRecorder must not be null");
        this.fullRefundWindow = Objects.requireNonNull(fullRefundWindow, "fullRefundWindow must not be null");
        this.clock = Objects.requireNonNull(clock, "clock must not be null");
    }

    @Transactional
    public PaymentStatusResult execute(RequestRefundCommand command) {
        Payment payment = paymentRepository.findByIdAndAccountId(command.paymentId(), command.accountId())
                .orElseThrow(() -> new PaymentNotFoundException(command.paymentId().toString()));

        outcomeRecorder.recordRefunded(payment, clock.instant(), fullRefundWindow);
        Payment saved = paymentRepository.save(payment);
        return PaymentStatusResult.from(saved);
    }
}
