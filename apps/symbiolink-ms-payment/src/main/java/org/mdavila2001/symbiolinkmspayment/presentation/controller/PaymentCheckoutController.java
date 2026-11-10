package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import jakarta.validation.Valid;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionCommand;
import org.mdavila2001.symbiolinkmspayment.application.dto.CreateCheckoutSessionResult;
import org.mdavila2001.symbiolinkmspayment.application.usecase.CreateCheckoutSessionUseCase;
import org.mdavila2001.symbiolinkmspayment.infrastructure.security.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.CreateCheckoutSessionRequest;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.PaymentCheckoutResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentCheckoutController {

    private final CreateCheckoutSessionUseCase createCheckoutSessionUseCase;

    public PaymentCheckoutController(CreateCheckoutSessionUseCase createCheckoutSessionUseCase) {
        this.createCheckoutSessionUseCase = createCheckoutSessionUseCase;
    }

    @PostMapping("/checkout-sessions")
    public ResponseEntity<PaymentCheckoutResponse> createCheckoutSession(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @Valid @RequestBody CreateCheckoutSessionRequest request) {
        CreateCheckoutSessionCommand command = new CreateCheckoutSessionCommand(
                account.accountId(),
                request.planCode(),
                request.billingPeriod(),
                request.idempotencyKey());

        CreateCheckoutSessionResult result = createCheckoutSessionUseCase.execute(command);
        PaymentCheckoutResponse response = new PaymentCheckoutResponse(
                result.paymentId(),
                result.planCode(),
                result.billingPeriod(),
                result.amountMinor(),
                result.currency(),
                result.status(),
                result.checkoutUrl(),
                result.providerSessionId());

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}

