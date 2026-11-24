package org.mdavila2001.symbiolinkmspayment.application.usecase;

import java.time.Clock;
import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmspayment.application.dto.MockOutcomeType;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.SimulateMockOutcomeCommand;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDescriptor;
import org.mdavila2001.symbiolinkmspayment.domain.model.SimulatedCardDetails;
import org.mdavila2001.symbiolinkmspayment.domain.port.BlockedCardRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.CardFingerprintHasher;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentErrorLogRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;

/**
 * Authenticated simulation endpoint backing /dashboard/payments/mock-checkout (anti-IDOR by (id, accountId)).
 */
public class SimulateMockOutcomeUseCase {

    private static final String DECLINED_TEST_CARD_REASON = "TEST_CARD_DECLINED";

    private final SimulatedOutcomeTransactionService transactionService;
    private final CardFingerprintHasher cardFingerprintHasher;

    public SimulateMockOutcomeUseCase(
            PaymentRepository paymentRepository,
            PaymentOutcomeRecorder outcomeRecorder,
            BlockedCardRepository blockedCardRepository,
            PaymentErrorLogRepository errorLogRepository,
            CardFingerprintHasher cardFingerprintHasher,
            Clock clock) {
        this(
                new SimulatedOutcomeTransactionService(
                        paymentRepository, outcomeRecorder, blockedCardRepository, errorLogRepository, clock),
                cardFingerprintHasher);
    }

    public SimulateMockOutcomeUseCase(
            SimulatedOutcomeTransactionService transactionService,
            CardFingerprintHasher cardFingerprintHasher) {
        this.transactionService = Objects.requireNonNull(transactionService);
        this.cardFingerprintHasher = Objects.requireNonNull(cardFingerprintHasher);
    }

    public PaymentStatusResult execute(SimulateMockOutcomeCommand command) {
        if (command.outcome() == MockOutcomeType.CANCELED) {
            return transactionService.executeAttempt(
                            command.paymentId(), command.accountId(), MockOutcomeType.CANCELED, null, null,
                            Optional.empty())
                    .statusResult();
        }
        return executeWithOptionalCard(command);
    }

    private PaymentStatusResult executeWithOptionalCard(SimulateMockOutcomeCommand command) {
        SimulatedCardDetails cardDetails = parseCardIfPresent(command);
        SimulatedCardDescriptor cardDescriptor = cardDetails == null
                ? null
                : cardFingerprintHasher.fingerprint(cardDetails.digits());
        MockOutcomeType effectiveOutcome = resolveOutcome(command.outcome(), cardDetails);
        String effectiveReason = resolveReason(command.failureReason(), cardDetails);

        var execution = transactionService.executeAttempt(
                command.paymentId(),
                command.accountId(),
                effectiveOutcome,
                effectiveReason,
                cardDescriptor,
                cardToBlock(cardDetails, cardDescriptor));
        if (execution.blockedException() != null) {
            throw execution.blockedException();
        }
        return execution.statusResult();
    }

    private Optional<SimulatedCardDescriptor> cardToBlock(
            SimulatedCardDetails cardDetails, SimulatedCardDescriptor cardDescriptor) {
        boolean declinedTestCard = cardDetails != null && cardDetails.isDeclinedTestCard();
        return declinedTestCard ? Optional.of(cardDescriptor) : Optional.empty();
    }

    private SimulatedCardDetails parseCardIfPresent(SimulateMockOutcomeCommand command) {
        if (!command.hasCardPayload()) {
            return null;
        }
        return SimulatedCardDetails.parseAndValidate(
                command.cardHolderName(),
                command.cardNumber(),
                command.expiryMonth(),
                command.expiryYear(),
                command.cvv());
    }

    private MockOutcomeType resolveOutcome(MockOutcomeType requested, SimulatedCardDetails cardDetails) {
        if (cardDetails != null && cardDetails.isDeclinedTestCard()) {
            return MockOutcomeType.FAILED;
        }
        return requested;
    }

    private String resolveReason(String requestedReason, SimulatedCardDetails cardDetails) {
        if (requestedReason != null && !requestedReason.isBlank()) {
            return requestedReason;
        }
        return cardDetails != null && cardDetails.isDeclinedTestCard() ? DECLINED_TEST_CARD_REASON : null;
    }
}
