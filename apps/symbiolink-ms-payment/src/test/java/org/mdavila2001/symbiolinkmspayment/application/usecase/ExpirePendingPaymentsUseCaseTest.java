package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.support.InMemoryPaymentRepository;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;

class ExpirePendingPaymentsUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-11T12:00:00Z");
    private static final Duration TTL = Duration.ofMinutes(30);

    private InMemoryPaymentRepository repository;
    private ExpirePendingPaymentsUseCase useCase;

    @BeforeEach
    void setUp() {
        repository = new InMemoryPaymentRepository();
        useCase = new ExpirePendingPaymentsUseCase(repository, TTL, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    @DisplayName("Should expire a PENDING payment older than the TTL and keep a fresh one")
    void shouldExpireOnlyTheStaleOnes() {
        Payment stale = repository.save(PaymentFixtures.pendingCreatedAt(UUID.randomUUID(), "old", NOW.minus(Duration.ofMinutes(31))));
        Payment fresh = repository.save(PaymentFixtures.pendingCreatedAt(UUID.randomUUID(), "new", NOW.minus(Duration.ofMinutes(29))));

        int expired = useCase.execute();

        assertThat(expired).isEqualTo(1);
        assertThat(repository.findById(stale.id()).orElseThrow().status()).isEqualTo(PaymentStatus.EXPIRED);
        assertThat(repository.findById(fresh.id()).orElseThrow().status()).isEqualTo(PaymentStatus.PENDING);
    }

    @Test
    @DisplayName("Should never touch a payment that already succeeded, however old")
    void shouldIgnoreNonPending() {
        Payment paid = PaymentFixtures.pendingCreatedAt(UUID.randomUUID(), "paid", NOW.minus(Duration.ofDays(2)));
        paid.markSucceeded("pi_1");
        repository.save(paid);

        assertThat(useCase.execute()).isZero();
        assertThat(repository.findById(paid.id()).orElseThrow().status()).isEqualTo(PaymentStatus.SUCCEEDED);
    }

    @Test
    @DisplayName("Should report zero when there is nothing to expire")
    void shouldReturnZeroWhenEmpty() {
        assertThat(useCase.execute()).isZero();
    }
}
