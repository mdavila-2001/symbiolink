package org.mdavila2001.symbiolinkmspayment.domain.model;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigInteger;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;
import org.mdavila2001.symbiolinkmspayment.domain.state.SucceededState;
import org.mdavila2001.symbiolinkmspayment.support.PaymentFixtures;

class PaymentTest {

    @Test
    @DisplayName("Should create payment with PENDING status and correct price for PRO monthly")
    void shouldCreatePaymentProMonthly() {
        UUID accountId = UUID.randomUUID();
        Payment payment = Payment.create(
                accountId,
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-123");

        assertEquals(PaymentStatus.PENDING, payment.status());
        assertEquals(999L, payment.money().amountMinor());
        assertEquals("USD", payment.money().currency());
        assertEquals("mock", payment.provider());
        assertNull(payment.paidAt());
        assertTrue(payment.isOwnedBy(accountId));
    }

    @Test
    @DisplayName("Should create payment with PENDING status and discounted price for PRO annual")
    void shouldCreatePaymentProAnnual() {
        Payment payment = Payment.create(
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.ANNUAL,
                "mock",
                "idemp-annual");

        assertEquals(9900L, payment.money().amountMinor());
        assertEquals(PaymentStatus.PENDING, payment.status());
    }

    @Test
    @DisplayName("Should create payment with correct price for ENTERPRISE monthly and annual")
    void shouldCreatePaymentEnterprise() {
        Payment monthly = Payment.create(
                UUID.randomUUID(),
                PlanCode.ENTERPRISE,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-ent-m");
        assertEquals(2999L, monthly.money().amountMinor());

        Payment annual = Payment.create(
                UUID.randomUUID(),
                PlanCode.ENTERPRISE,
                BillingPeriod.ANNUAL,
                "mock",
                "idemp-ent-a");
        assertEquals(29900L, annual.money().amountMinor());
    }

    @Test
    @DisplayName("Should transition from PENDING to SUCCEEDED and set paidAt")
    void shouldTransitionToSucceeded() {
        Payment payment = Payment.create(
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-1");

        payment.markSucceeded("pi_mock_123");

        assertEquals(PaymentStatus.SUCCEEDED, payment.status());
        assertEquals("pi_mock_123", payment.providerPaymentId());
        assertNotNull(payment.paidAt());
    }

    @Test
    @DisplayName("Should transition from PENDING to FAILED")
    void shouldTransitionToFailed() {
        Payment payment = Payment.create(
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-fail");

        payment.markFailed("INSUFFICIENT_FUNDS");

        assertEquals(PaymentStatus.FAILED, payment.status());
        assertEquals("INSUFFICIENT_FUNDS", payment.failureCode());
    }

    @Test
    @DisplayName("Should transition from SUCCEEDED to REFUNDED")
    void shouldTransitionToRefunded() {
        Payment payment = Payment.create(
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-ref");

        payment.markSucceeded("pi_mock_ref");
        payment.markRefunded();

        assertEquals(PaymentStatus.REFUNDED, payment.status());
    }

    @Test
    @DisplayName("Should reject invalid state transitions")
    void shouldRejectInvalidTransitions() {
        Payment payment = Payment.create(
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                "mock",
                "idemp-inv");

        assertThrows(InvalidPaymentStateException.class, payment::markRefunded);

        payment.markFailed("ERROR");
        assertThrows(InvalidPaymentStateException.class, () -> payment.markSucceeded("pi_123"));
    }

    @Test
    @DisplayName("Should refund 100% before 48 hours and at exact 48-hour boundary")
    void shouldRefundFullAmountWithinAndAtExact48Hours() {
        Instant paidAt = Instant.parse("2026-11-01T12:00:00Z");
        Duration window = Duration.ofHours(48);

        Payment beforeBoundary = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-24h", paidAt);
        beforeBoundary.refund(paidAt.plus(Duration.ofHours(24)), window);
        assertEquals(PaymentStatus.REFUNDED, beforeBoundary.status());
        assertEquals(999L, beforeBoundary.money().amountMinor());
        assertEquals(999L, beforeBoundary.refundedAmountMinor());

        Payment exactBoundary = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-48h", paidAt);
        exactBoundary.refund(paidAt.plus(Duration.ofHours(48)), window);
        assertEquals(PaymentStatus.REFUNDED, exactBoundary.status());
        assertEquals(999L, exactBoundary.refundedAmountMinor());
    }

    @Test
    @DisplayName("Should prorate refund after 48 hours using integer math (999 cents, 10 days used = 666 cents)")
    void shouldProrateRefundAfter48Hours() {
        Instant paidAt = Instant.parse("2026-11-01T12:00:00Z");
        Duration window = Duration.ofHours(48);

        Payment justAfter48h = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-48h1s", paidAt);
        justAfter48h.refund(paidAt.plus(Duration.ofHours(48).plusSeconds(1)), window);
        assertEquals(PaymentStatus.REFUNDED, justAfter48h.status());
        assertEquals(999L, justAfter48h.money().amountMinor());
        assertEquals(932L, justAfter48h.refundedAmountMinor());

        Payment tenDaysUsed = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-10d", paidAt);
        tenDaysUsed.refund(paidAt.plus(Duration.ofDays(10)), window);
        assertEquals(PaymentStatus.REFUNDED, tenDaysUsed.status());
        assertEquals(999L, tenDaysUsed.money().amountMinor());
        assertEquals(666L, tenDaysUsed.refundedAmountMinor());
    }

    @Test
    @DisplayName("Should reject refund at exact 30 days, day 31, or when prorated amount truncates to zero")
    void shouldRejectRefundWhenCycleConsumedOrCalculatedAmountZero() {
        Instant paidAt = Instant.parse("2026-11-01T12:00:00Z");
        Duration window = Duration.ofHours(48);

        Payment day30 = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-30d", paidAt);
        assertThrows(
                InvalidPaymentStateException.class,
                () -> day30.refund(paidAt.plus(Duration.ofDays(30)), window));
        assertEquals(PaymentStatus.SUCCEEDED, day30.status());
        assertNull(day30.refundedAmountMinor());

        Payment day31 = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-31d", paidAt);
        assertThrows(
                InvalidPaymentStateException.class,
                () -> day31.refund(paidAt.plus(Duration.ofDays(31)), window));

        Payment tinyPayment = PaymentFixtures.succeededWithAmountPaidAt(UUID.randomUUID(), "ref-1cent", 1L, paidAt);
        assertThrows(
                InvalidPaymentStateException.class,
                () -> tinyPayment.refund(paidAt.plus(Duration.ofDays(10)), window));
        assertEquals(PaymentStatus.SUCCEEDED, tinyPayment.status());
        assertNull(tinyPayment.refundedAmountMinor());
    }

    @Test
    @DisplayName("Should reject second refund on already REFUNDED payment or SUCCEEDED payment without paidAt")
    void shouldRejectRepeatedRefundAndMissingPaidAt() {
        Instant paidAt = Instant.parse("2026-11-01T12:00:00Z");
        Duration window = Duration.ofHours(48);

        Payment payment = PaymentFixtures.succeededPaidAt(UUID.randomUUID(), "ref-twice", paidAt);
        payment.refund(paidAt.plus(Duration.ofHours(12)), window);
        assertThrows(
                InvalidPaymentStateException.class,
                () -> payment.refund(paidAt.plus(Duration.ofHours(13)), window));
        assertThrows(InvalidPaymentStateException.class, payment::markRefunded);

        Payment withoutPaidAt = new Payment(
                UUID.randomUUID(),
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.MONTHLY,
                Money.ofUsd(999L),
                null,
                new SucceededState(),
                "mock",
                "sess_no_paid_at",
                "pi_no_paid_at",
                null,
                "idemp-no-paid-at",
                null,
                1L,
                null,
                paidAt,
                paidAt);
        assertThrows(
                InvalidPaymentStateException.class,
                () -> withoutPaidAt.refund(paidAt.plus(Duration.ofHours(1)), window));
    }

    @Test
    @DisplayName("Should calculate exact prorated refund for small amounts and near/at Long.MAX_VALUE without overflow")
    void shouldCalculateProratedRefundWithoutLongOverflow() {
        Instant paidAt = Instant.parse("2026-11-01T12:00:00Z");
        Duration window = Duration.ofHours(48);

        Payment twoCents = PaymentFixtures.succeededWithAmountPaidAt(UUID.randomUUID(), "ref-2c", 2L, paidAt);
        twoCents.refund(paidAt.plus(Duration.ofDays(2).plusSeconds(1)), window);
        assertEquals(1L, twoCents.refundedAmountMinor());

        long nearMax = Long.MAX_VALUE - 17L;
        Payment nearMaxPayment =
                PaymentFixtures.succeededWithAmountPaidAt(UUID.randomUUID(), "ref-near-max", nearMax, paidAt);
        nearMaxPayment.refund(paidAt.plus(Duration.ofDays(10)), window);
        assertEquals(expectedProrated(nearMax, 10L), nearMaxPayment.refundedAmountMinor());
        assertTrue(nearMaxPayment.refundedAmountMinor() > 0L);
        assertTrue(nearMaxPayment.refundedAmountMinor() < nearMax);

        for (long usedDays : new long[] {2L, 3L, 10L, 15L, 28L, 29L}) {
            Payment maxPayment = PaymentFixtures.succeededWithAmountPaidAt(
                    UUID.randomUUID(), "ref-max-" + usedDays, Long.MAX_VALUE, paidAt);
            Instant requestAt = paidAt.plus(Duration.ofDays(usedDays).plusSeconds(1));
            maxPayment.refund(requestAt, window);
            long refunded = maxPayment.refundedAmountMinor();
            assertEquals(expectedProrated(Long.MAX_VALUE, usedDays), refunded);
            assertTrue(refunded > 0L);
            assertTrue(refunded < Long.MAX_VALUE);
        }
    }

    private static long expectedProrated(long amountMinor, long usedDays) {
        return BigInteger.valueOf(amountMinor)
                .multiply(BigInteger.valueOf(30L - usedDays))
                .divide(BigInteger.valueOf(30L))
                .longValueExact();
    }

    @Test
    @DisplayName("Should prorate ANNUAL plans over 365 days instead of 30 days")
    void shouldProrateAnnualPlanOver365Days() {
        Instant paidAt = Instant.parse("2026-01-01T00:00:00Z");
        Duration window = Duration.ofHours(48);
        Payment annual = new Payment(
                UUID.randomUUID(),
                UUID.randomUUID(),
                PlanCode.PRO,
                BillingPeriod.ANNUAL,
                Money.ofUsd(9900L),
                null,
                new SucceededState(),
                "mock",
                "sess_annual",
                "pi_annual",
                null,
                "idemp-annual-ref",
                null,
                1L,
                paidAt,
                paidAt,
                paidAt);

        annual.refund(paidAt.plus(Duration.ofDays(35)), window);

        long expected = (9900L / 365L) * 330L + ((9900L % 365L) * 330L) / 365L;
        assertEquals(PaymentStatus.REFUNDED, annual.status());
        assertEquals(expected, annual.refundedAmountMinor());
        assertThrows(
                InvalidPaymentStateException.class,
                () -> annual.refund(paidAt.plus(Duration.ofDays(365)), window));
    }
}

