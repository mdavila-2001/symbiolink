package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.MockOutcomeType;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.CardBlockedException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCard;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentErrorLog;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Transactional boundary for simulated outcomes so blocked-card audit records commit cleanly
 * before throwing CardBlockedException to the caller.
 */
public class SimulatedOutcomeTransactionService {

    public static final String CARD_BLOCKED_CODE = "ERR_PAYMENT_CARD_BLOCKED";
    private static final String MOCK_PAYMENT_PREFIX = "mock_pay_";
    private static final String DEFAULT_DECLINE_CODE = "CARD_DECLINED";
    private static final String TEST_CARD_DECLINED_MESSAGE =
            "La tarjeta simulada terminada en %s fue rechazada por la pasarela y quedó bloqueada.";
    private static final String BLOCKED_ATTEMPT_MESSAGE =
            "La tarjeta terminada en %s está bloqueada por un intento fallido previo. Un administrador debe desbloquearla.";

    private final PaymentRepository paymentRepository;
    private final PaymentOutcomeRecorder outcomeRecorder;
    private final BlockedCardRepository blockedCardRepository;
    private final PaymentErrorLogRepository errorLogRepository;
    private final Clock clock;

    public SimulatedOutcomeTransactionService(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            BlockedCardRepository blockedCardRepository,
            PaymentErrorLogRepository errorLogRepository,
            Clock clock) {
        this.paymentRepository = Objects.requireNonNull(paymentRepository);
        this.outcomeRecorder = Objects.requireNonNull(outcomeRecorder);
        this.blockedCardRepository = Objects.requireNonNull(blockedCardRepository);
        this.errorLogRepository = Objects.requireNonNull(errorLogRepository);
        this.clock = Objects.requireNonNull(clock);
    }

    @Transactional
    public OutcomeExecutionResult executeAttempt(
            UUID paymentId,
            UUID accountId,
            MockOutcomeType effectiveOutcome,
            String effectiveFailureReason,
            SimulatedCardDescriptor cardDescriptor,
            Optional<SimulatedCardDescriptor> cardToBlock) {
        Payment payment = paymentRepository.findByIdAndAccountId(paymentId, accountId)
                .orElseThrow(() -> new PaymentNotFoundException(paymentId.toString()));

        if (cardDescriptor != null) {
            Optional<CardBlockedException> blocked = recordIfAlreadyBlocked(payment, accountId, cardDescriptor);
            if (blocked.isPresent()) {
                return OutcomeExecutionResult.blocked(blocked.get());
            }
        }
        PaymentStatusResult statusResult = applyAndPersistOutcome(
                payment, accountId, effectiveOutcome, effectiveFailureReason, cardToBlock);
        return OutcomeExecutionResult.completed(statusResult);
    }

    private Optional<CardBlockedException> recordIfAlreadyBlocked(
            Payment payment,
            UUID accountId,
            SimulatedCardDescriptor card) {
        Optional<BlockedCard> existing = blockedCardRepository.findByFingerprintForUpdate(card.fingerprint());
        if (existing.isEmpty() || !existing.get().isBlocked()) {
            return Optional.empty();
        }
        Instant now = clock.instant();
        BlockedCard locked = existing.get();
        locked.recordBlockedAttempt(now);
        blockedCardRepository.save(locked);

        String message = BLOCKED_ATTEMPT_MESSAGE.formatted(card.last4());
        errorLogRepository.save(PaymentErrorLog.create(
                payment.id(), accountId, card, CARD_BLOCKED_CODE, message, now));
        return Optional.of(new CardBlockedException(locked.id(), card.last4(), card.brand(), message));
    }

    private PaymentStatusResult applyAndPersistOutcome(
            Payment payment,
            UUID accountId,
            MockOutcomeType outcome,
            String failureReason,
            Optional<SimulatedCardDescriptor> cardToBlock) {
        switch (outcome) {
            case SUCCEEDED -> outcomeRecorder.recordSucceeded(payment, MOCK_PAYMENT_PREFIX + payment.id());
            case FAILED -> handleFailureOutcome(payment, accountId, failureReason, cardToBlock);
            case CANCELED -> payment.markCanceled();
        }
        return PaymentStatusResult.from(paymentRepository.save(payment));
    }

    private void handleFailureOutcome(
            Payment payment,
            UUID accountId,
            String failureReason,
            Optional<SimulatedCardDescriptor> cardToBlock) {
        String reasonCode = (failureReason != null && !failureReason.isBlank())
                ? failureReason.trim()
                : DEFAULT_DECLINE_CODE;
        boolean wasPending = payment.status() == PaymentStatus.PENDING;
        outcomeRecorder.recordFailed(payment, reasonCode);
        // Only the gateway's decline test cards are blocked, and only by the failure that settles the payment:
        // a user-picked "failed" outcome, or a repeat call on an already settled payment, must not block anyone.
        if (!wasPending || cardToBlock.isEmpty()) {
            return;
        }
        SimulatedCardDescriptor card = cardToBlock.get();
        Instant now = clock.instant();
        String message = TEST_CARD_DECLINED_MESSAGE.formatted(card.last4());
        errorLogRepository.save(PaymentErrorLog.create(payment.id(), accountId, card, reasonCode, message, now));
        upsertBlockedCard(card, reasonCode, message, now);
    }

    private void upsertBlockedCard(
            SimulatedCardDescriptor card,
            String reasonCode,
            String message,
            Instant now) {
        Optional<BlockedCard> existing = blockedCardRepository.findByFingerprintForUpdate(card.fingerprint());
        if (existing.isPresent()) {
            BlockedCard existingCard = existing.get();
            existingCard.reblock(reasonCode, message, now);
            blockedCardRepository.save(existingCard);
            return;
        }
        blockedCardRepository.save(BlockedCard.createBlocked(card, reasonCode, message, now));
    }

    public record OutcomeExecutionResult(
            PaymentStatusResult statusResult,
            CardBlockedException blockedException) {

        static OutcomeExecutionResult completed(PaymentStatusResult statusResult) {
            return new OutcomeExecutionResult(statusResult, null);
        }

        static OutcomeExecutionResult blocked(CardBlockedException exception) {
            return new OutcomeExecutionResult(null, exception);
        }
    }
}
