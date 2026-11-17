package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.domain.exception.PaymentNotFoundException;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;

class GetPaymentUseCaseTest {

    private final InMemoryPaymentRepository repository = new InMemoryPaymentRepository();
    private final GetPaymentUseCase useCase = new GetPaymentUseCase(repository);

    @Test
    @DisplayName("Should return the payment to its owner")
    void shouldReturnToOwner() {
        UUID owner = UUID.randomUUID();
        Payment payment = repository.save(PaymentFixtures.pending(owner, "k1"));

        PaymentStatusResult result = useCase.execute(payment.id(), owner);

        assertThat(result.paymentId()).isEqualTo(payment.id());
        assertThat(result.status()).isEqualTo(PaymentStatus.PENDING);
        assertThat(result.amountMinor()).isEqualTo(999L);
    }

    @Test
    @DisplayName("Should return the latest SUCCEEDED payment even after a newer FAILED attempt (anti-IDOR)")
    void shouldReturnLatestSucceededPaymentForOwner() {
        UUID owner = UUID.randomUUID();
        UUID stranger = UUID.randomUUID();
        Instant base = Instant.parse("2026-11-10T10:00:00Z");

        Payment succeeded = repository.save(PaymentFixtures.succeededPaidAt(owner, "k-ok", base.plusSeconds(10)));

        Payment newerFailed = PaymentFixtures.pendingCreatedAt(owner, "k-fail", base.plusSeconds(60));
        newerFailed.attachCheckoutSession("sess-fail", "https://checkout/fail");
        newerFailed.markFailed("card_declined");
        repository.save(newerFailed);

        PaymentStatusResult latestSucceeded = useCase.executeLatest(owner, Optional.of(PaymentStatus.SUCCEEDED));
        PaymentStatusResult latestOverall = useCase.executeLatest(owner, Optional.empty());

        assertThat(latestSucceeded.paymentId()).isEqualTo(succeeded.id());
        assertThat(latestOverall.paymentId()).isEqualTo(newerFailed.id());
        assertThatThrownBy(() -> useCase.executeLatest(stranger, Optional.of(PaymentStatus.SUCCEEDED)))
                .isInstanceOf(PaymentNotFoundException.class);
    }

    @Test
    @DisplayName("Should answer 'not found' for another account's payment (anti-IDOR)")
    void shouldHideForeignPayment() {
        Payment payment = repository.save(PaymentFixtures.pending(UUID.randomUUID(), "k1"));

        assertThatThrownBy(() -> useCase.execute(payment.id(), UUID.randomUUID()))
                .isInstanceOf(PaymentNotFoundException.class);
    }

    @Test
    @DisplayName("Should answer 'not found' for an unknown payment")
    void shouldFailForUnknown() {
        assertThatThrownBy(() -> useCase.execute(UUID.randomUUID(), UUID.randomUUID()))
                .isInstanceOf(PaymentNotFoundException.class);
    }
}
