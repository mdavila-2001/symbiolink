package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import java.util.Map;
import org.mdavila2001.symbiolinkmspayment.application.dto.HandleGatewayWebhookCommand;
import org.mdavila2001.symbiolinkmspayment.application.usecase.HandleGatewayWebhookUseCase;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.MockWebhookRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Only exists while the simulated ("mock") gateway is the active provider: its "signature" is weak by design
 * (the checkout page itself triggers the confirmation), so this endpoint must not be reachable with any other.
 */
@RestController
@ConditionalOnProperty(name = "payment.gateway.provider", havingValue = "mock", matchIfMissing = true)
@RequestMapping("/api/v1/payments/webhooks")
public class PaymentWebhookController {

    private final HandleGatewayWebhookUseCase handleGatewayWebhookUseCase;

    public PaymentWebhookController(HandleGatewayWebhookUseCase handleGatewayWebhookUseCase) {
        this.handleGatewayWebhookUseCase = handleGatewayWebhookUseCase;
    }

    @PostMapping("/mock")
    public ResponseEntity<Map<String, Object>> handleMockWebhook(
            @RequestHeader(name = "X-Payment-Signature") String signature,
            @RequestBody MockWebhookRequest request) {
        String rawPayload = "{\"eventId\":\"" + request.eventId()
                + "\",\"eventType\":\"" + request.eventType()
                + "\",\"sessionId\":\"" + request.sessionId() + "\"}";

        HandleGatewayWebhookCommand command = new HandleGatewayWebhookCommand(
                "mock",
                rawPayload,
                signature,
                request.eventId(),
                request.eventType(),
                request.sessionId(),
                request.paymentId(),
                request.failureReason());

        handleGatewayWebhookUseCase.execute(command);
        return ResponseEntity.ok(Map.of("received", true));
    }
}

