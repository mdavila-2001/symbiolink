package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

public class GetPaymentUseCase {

    private final PaymentRepository paymentRepository;

    public GetPaymentUseCase(PaymentRepository paymentRepository) {
        this.paymentRepository = paymentRepository;
    }

    /** Anti-IDOR: the lookup always carries the caller's account id, so another account's payment is "not found". */
    @Transactional(readOnly = true)
    public PaymentStatusResult execute(UUID paymentId, UUID accountId) {
        Payment payment = paymentRepository.findByIdAndAccountId(paymentId, accountId)
                .orElseThrow(() -> new PaymentNotFoundException(paymentId.toString()));
        return PaymentStatusResult.from(payment);
    }

    /** Anti-IDOR: queries only the caller's account payments, optionally filtered by status. */
    @Transactional(readOnly = true)
    public PaymentStatusResult executeLatest(UUID accountId, Optional<PaymentStatus> status) {
        Optional<Payment> payment = status.isPresent()
                ? paymentRepository.findLatestByAccountIdAndStatus(accountId, status.get())
                : paymentRepository.findLatestByAccountId(accountId);
        return PaymentStatusResult.from(
                payment.orElseThrow(() -> new PaymentNotFoundException("latest")));
    }
}
