package org.mdavila2001.symbiolinkmspayment.domain.port;

import org.mdavila2001.symbiolinkmspayment.domain.model.Payment;

public interface PaymentGateway {

    record CheckoutSessionResult(String sessionId, String checkoutUrl) {}

    CheckoutSessionResult createCheckoutSession(Payment payment);

    boolean verifyWebhookSignature(String rawPayload, String signatureHeader);
}

