package org.mdavila2001.symbiolinkmspayment.infrastructure.adapter;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.domain.model.BillingPeriod;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.model.PlanCode;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;

class MockPaymentGatewayAdapterTest {

    private static final String SECRET = "super-secret-webhook-key-32-chars";
    private final MockPaymentGatewayAdapter adapter =
            new MockPaymentGatewayAdapter("http://localhost:4200/dashboard/payments/mock-checkout", SECRET);

    @Test
    @DisplayName("Should include session_id and payment_id in generated mock checkout URL")
    void shouldIncludePaymentIdInCheckoutUrl() {
        Payment payment = Payment.create(UUID.randomUUID(), PlanCode.ENTERPRISE, BillingPeriod.MONTHLY, "mock", "k1");

        PaymentGateway.CheckoutSessionResult result = adapter.createCheckoutSession(payment);

        assertTrue(result.checkoutUrl().contains("session_id=" + result.sessionId()));
        assertTrue(result.checkoutUrl().contains("payment_id=" + payment.id()));
        assertTrue(result.checkoutUrl().contains("plan=ENTERPRISE"));
    }

    @Test
    @DisplayName("Should accept exact webhook secret and reject weak mock_sig_ prefix")
    void shouldRequireExactWebhookSignature() {
        assertTrue(adapter.verifyWebhookSignature("{}", SECRET));
        assertFalse(adapter.verifyWebhookSignature("{}", "mock_sig_bypass"));
        assertFalse(adapter.verifyWebhookSignature("{}", "wrong-secret"));
        assertFalse(adapter.verifyWebhookSignature("{}", " "));
        assertFalse(adapter.verifyWebhookSignature("{}", null));
    }
}
