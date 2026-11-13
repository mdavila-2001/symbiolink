package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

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
