package org.mdavila2001.symbiolinkmspayment.infrastructure.adapter;

import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;
import org.mdavila2001.symbiolinkmspayment.domain.port.PaymentGateway;

public class MockPaymentGatewayAdapter implements PaymentGateway {

    private final String checkoutBaseUrl;
    private final String webhookSecret;

    public MockPaymentGatewayAdapter(String checkoutBaseUrl, String webhookSecret) {
        this.checkoutBaseUrl = checkoutBaseUrl;
        this.webhookSecret = webhookSecret;
    }

    @Override
    public CheckoutSessionResult createCheckoutSession(Payment payment) {
        String sessionId = "mock_sess_" + UUID.randomUUID();
        String checkoutUrl = String.format(
                "%s?session_id=%s&account_id=%s&plan=%s&period=%s&amount=%d&currency=%s",
                checkoutBaseUrl,
                sessionId,
                payment.accountId(),
                payment.planCode(),
                payment.billingPeriod(),
                payment.money().amountMinor(),
                payment.money().currency());
        return new CheckoutSessionResult(sessionId, checkoutUrl);
    }

    @Override
    public boolean verifyWebhookSignature(String rawPayload, String signatureHeader) {
        if (signatureHeader == null || signatureHeader.isBlank()) {
            return false;
        }
        // In the mock adapter, we accept either matching secret or test header 'mock-signature'
        return signatureHeader.equals(webhookSecret) || signatureHeader.startsWith("mock_sig_");
    }
}

