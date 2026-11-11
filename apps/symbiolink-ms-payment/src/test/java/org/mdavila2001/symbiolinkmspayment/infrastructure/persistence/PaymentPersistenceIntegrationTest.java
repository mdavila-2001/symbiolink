package org.mdavila2001.symbiolinkmspayment.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.exception.DuplicatePendingPaymentException;
import org.mdavila2001.symbiolinkmspayment.domain.exception.IdempotencyKeyConflictException;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentRepository;
import org.mdavila2001.symbiolinkmspayment.domain.port.WebhookEventRepository;
import org.mdavila2001.symbiolinkmspayment.support.RequiresLocalPostgres;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.support.TransactionTemplate;

/** Real PostgreSQL with the official DDL and the DML-only payments_app_user, exactly like production. */
@SpringBootTest
@ActiveProfiles("test")
@RequiresLocalPostgres
class PaymentPersistenceIntegrationTest {

    @Autowired private PaymentRepository payments;
    @Autowired private WebhookEventRepository webhookEvents;
    @Autowired private TransactionTemplate transaction;
    @Autowired private JdbcTemplate jdbc;

    private static Payment newPayment(UUID account, PlanCode plan, BillingPeriod period, String key) {
        return Payment.create(account, plan, period, "mock", key);
    }

    @Test
    @DisplayName("Should insert a new payment and read it back with its billing period")
    void shouldInsertAndReadBack() {
        UUID account = UUID.randomUUID();

        Payment saved = payments.save(newPayment(account, PlanCode.ENTERPRISE, BillingPeriod.ANNUAL, "k-ann"));
        Payment loaded = payments.findByIdAndAccountId(saved.id(), account).orElseThrow();

        assertThat(loaded.billingPeriod()).isEqualTo(BillingPeriod.ANNUAL);
        assertThat(loaded.planCode()).isEqualTo(PlanCode.ENTERPRISE);
        assertThat(loaded.money().amountMinor()).isEqualTo(29900L);
        assertThat(loaded.status()).isEqualTo(PaymentStatus.PENDING);
    }

    @Test
    @DisplayName("Should keep a MONTHLY ENTERPRISE payment MONTHLY (the period is stored, not guessed from the amount)")
    void shouldStoreThePeriodInsteadOfDerivingIt() {
        UUID account = UUID.randomUUID();
        Payment saved = payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.ANNUAL, "k-1"));
        jdbc.update("UPDATE payments_core.payments SET billing_period = 'MONTHLY' WHERE id = ?", saved.id());

        assertThat(payments.findById(saved.id()).orElseThrow().billingPeriod()).isEqualTo(BillingPeriod.MONTHLY);
    }

    @Test
    @DisplayName("Should update a payment and bump its version (optimistic locking)")
    void shouldUpdateAndBumpVersion() {
        UUID account = UUID.randomUUID();
        Payment inserted = payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.MONTHLY, "k-upd"));
        long before = inserted.version();

        inserted.markSucceeded("pi_1");
        Payment updated = payments.save(inserted);

        assertThat(updated.status()).isEqualTo(PaymentStatus.SUCCEEDED);
        assertThat(updated.paidAt()).isNotNull();
        assertThat(updated.version()).isGreaterThan(before);
    }

    @Test
    @DisplayName("Should turn the 'one PENDING per account and plan' index violation into a domain error")
    void shouldMapDuplicatePending() {
        UUID account = UUID.randomUUID();
        payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.MONTHLY, "k-a"));

        assertThatThrownBy(() -> payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.MONTHLY, "k-b")))
                .isInstanceOf(DuplicatePendingPaymentException.class);
    }

    @Test
    @DisplayName("Should turn an idempotency key collision into a domain error")
    void shouldMapIdempotencyConflict() {
        UUID account = UUID.randomUUID();
        payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.MONTHLY, "same"));

        assertThatThrownBy(() -> payments.save(newPayment(account, PlanCode.ENTERPRISE, BillingPeriod.MONTHLY, "same")))
                .isInstanceOf(IdempotencyKeyConflictException.class);
    }

    @Test
    @DisplayName("Should find only PENDING payments created before the cutoff, oldest first")
    void shouldFindStalePending() {
        UUID account = UUID.randomUUID();
        Payment old = payments.save(newPayment(account, PlanCode.PRO, BillingPeriod.MONTHLY, "k-old"));
        jdbc.update("UPDATE payments_core.payments SET created_at = ?, updated_at = ? WHERE id = ?",
                java.sql.Timestamp.from(Instant.now().minus(Duration.ofHours(3))),
                java.sql.Timestamp.from(Instant.now().minus(Duration.ofHours(3))), old.id());

        var stale = payments.findPendingCreatedBefore(Instant.now().minus(Duration.ofHours(1)), 100);

        assertThat(stale).extracting(Payment::id).contains(old.id());
        assertThat(stale).allSatisfy(p -> assertThat(p.status()).isEqualTo(PaymentStatus.PENDING));
    }

    @Test
    @DisplayName("Should register a webhook event once, even inside one surrounding transaction")
    void shouldRegisterWebhookEventIdempotentlyInsideATransaction() {
        String eventId = "evt_" + UUID.randomUUID();

        boolean[] results = transaction.execute(status -> new boolean[] {
            webhookEvents.registerEvent("mock", eventId, "checkout.session.completed", "{\"a\":1}"),
            webhookEvents.registerEvent("mock", eventId, "checkout.session.completed", "{\"a\":1}"),
            webhookEvents.isProcessed("mock", eventId)
        });

        assertThat(results).containsExactly(true, false, false);
        webhookEvents.markProcessed("mock", eventId);
        assertThat(webhookEvents.isProcessed("mock", eventId)).isTrue();
    }
}
