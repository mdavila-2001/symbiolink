package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import org.mdavila2001.symbiolinkmspayment.application.dto.PaymentStatusResult;
import org.mdavila2001.symbiolinkmspayment.application.dto.RequestRefundCommand;
import org.mdavila2001.symbiolinkmspayment.application.usecase.GetPaymentUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.RequestRefundUseCase;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.PaymentStatusResponse;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.domain.model.PaymentStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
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
    private final GetPaymentUseCase getPaymentUseCase;
    private final RequestRefundUseCase requestRefundUseCase;

    public PaymentCheckoutController(
            CreateCheckoutSessionUseCase createCheckoutSessionUseCase,
            GetPaymentUseCase getPaymentUseCase,
            RequestRefundUseCase requestRefundUseCase) {
        this.createCheckoutSessionUseCase = createCheckoutSessionUseCase;
        this.getPaymentUseCase = getPaymentUseCase;
        this.requestRefundUseCase = requestRefundUseCase;
    }

    /** Allows the web client to recover the latest payment (e.g. latest SUCCEEDED for refunds) across reloads. */
    @GetMapping("/latest")
    public PaymentStatusResponse getLatestPayment(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @RequestParam Optional<PaymentStatus> status) {
        PaymentStatusResult result = getPaymentUseCase.executeLatest(account.accountId(), status);
        return PaymentStatusResponse.from(result);
    }

    /** The web client polls this after coming back from the checkout page, until the status leaves PENDING. */
    @GetMapping("/{paymentId}")
    public PaymentStatusResponse getPayment(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable UUID paymentId) {
        PaymentStatusResult result = getPaymentUseCase.execute(paymentId, account.accountId());
        return PaymentStatusResponse.from(result);
    }

    @PostMapping("/{paymentId}/refund")
    public PaymentStatusResponse requestRefund(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable UUID paymentId) {
        PaymentStatusResult result = requestRefundUseCase.execute(
                new RequestRefundCommand(paymentId, account.accountId()));
        return PaymentStatusResponse.from(result);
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

