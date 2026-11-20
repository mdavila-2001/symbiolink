package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import jakarta.validation.Valid;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.SimulateMockOutcomeCommand;
import org.mdavila2001.symbiolinkmspayment.application.usecase.SimulateMockOutcomeUseCase;
import org.mdavila2001.symbiolinkmspayment.infrastructure.security.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.MockPaymentOutcomeRequest;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.PaymentStatusResponse;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated mock outcome endpoint for browser-driven checkout without exposing a weak public webhook.
 */
@RestController
@ConditionalOnProperty(name = "payment.gateway.provider", havingValue = "mock")
@RequestMapping("/api/v1/payments")
public class MockPaymentOutcomeController {

    private final SimulateMockOutcomeUseCase simulateMockOutcomeUseCase;

    public MockPaymentOutcomeController(SimulateMockOutcomeUseCase simulateMockOutcomeUseCase) {
        this.simulateMockOutcomeUseCase = simulateMockOutcomeUseCase;
    }

    @PostMapping("/{paymentId}/mock-outcome")
    public PaymentStatusResponse simulateOutcome(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable UUID paymentId,
            @Valid @RequestBody MockPaymentOutcomeRequest request) {
        SimulateMockOutcomeCommand command = new SimulateMockOutcomeCommand(
                paymentId,
                account.accountId(),
                request.outcome(),
                request.failureReason(),
                request.cardHolderName(),
                request.cardNumber(),
                request.expiryMonth(),
                request.expiryYear(),
                request.cvv());
        PaymentStatusResult result = simulateMockOutcomeUseCase.execute(command);
        return PaymentStatusResponse.from(result);
    }
}
