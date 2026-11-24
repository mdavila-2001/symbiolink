package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionCommand;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.IdempotencyKeyConflictException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.infrastructure.adapter.MockPaymentGatewayAdapter;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;

class CreateCheckoutSessionConcurrencyTest {

    /** Another request wins the unique constraint between our lookup and our save. */
    private static final class LosesTheRace extends InMemoryPaymentRepository {
        private final Payment winner;
        private boolean raced;

        LosesTheRace(Payment winner) {
            this.winner = winner;
        }

        @Override
        public Payment save(Payment payment) {
            if (!raced) {
                raced = true;
                storage.put(winner.id(), winner);
                throw new IdempotencyKeyConflictException(payment.accountId(), payment.idempotencyKey());
            }
            return super.save(payment);
        }
    }

    @Test
    @DisplayName("Should replay the winner's payment instead of failing when the idempotency key race is lost")
    void shouldReplayWinnerOnIdempotencyConflict() {
        UUID account = UUID.randomUUID();
        Payment winner = PaymentFixtures.pending(account, "same-key");
        CreateCheckoutSessionUseCase useCase = new CreateCheckoutSessionUseCase(
                new LosesTheRace(winner),
                new MockPaymentGatewayAdapter("http://localhost/checkout", "secret"),
                "mock");

        CreateCheckoutSessionResult result = useCase.execute(
                new CreateCheckoutSessionCommand(account, PlanCode.PRO, BillingPeriod.MONTHLY, "same-key"));

        assertThat(result.paymentId()).isEqualTo(winner.id());
    }
}
