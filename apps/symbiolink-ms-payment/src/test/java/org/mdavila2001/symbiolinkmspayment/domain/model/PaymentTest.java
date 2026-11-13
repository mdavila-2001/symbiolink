package org.mdavila2001.symbiolinkmspayment.domain.model;

import static org.junit.jupiter.api.Assertions.*;

import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.exception.InvalidPaymentStateException;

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
}

