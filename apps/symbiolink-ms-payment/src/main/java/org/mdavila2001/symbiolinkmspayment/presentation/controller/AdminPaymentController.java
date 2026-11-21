package org.mdavila2001.symbiolinkmspayment.presentation.controller;

import jakarta.validation.Valid;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmspayment.application.dto.BlockedCardView;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListBlockedCardsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.ListPaymentErrorLogsUseCase;
import org.mdavila2001.symbiolinkmspayment.application.usecase.UnblockCardUseCase;
import org.mdavila2001.symbiolinkmspayment.domain.model.BlockedCardStatus;
import org.mdavila2001.symbiolinkmspayment.infrastructure.security.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.BlockedCardResponse;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.PagedResponse;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.PaymentErrorLogResponse;
import org.mdavila2001.symbiolinkmspayment.presentation.dto.UnblockCardRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/payments")
public class AdminPaymentController {

    private static final String ADMIN_ROLE = "ROLE_ADMIN";

    private final ListBlockedCardsUseCase listBlockedCardsUseCase;
    private final ListPaymentErrorLogsUseCase listPaymentErrorLogsUseCase;
    private final UnblockCardUseCase unblockCardUseCase;

    public AdminPaymentController(
            ListBlockedCardsUseCase listBlockedCardsUseCase,
            ListPaymentErrorLogsUseCase listPaymentErrorLogsUseCase,
            UnblockCardUseCase unblockCardUseCase) {
        this.listBlockedCardsUseCase = listBlockedCardsUseCase;
        this.listPaymentErrorLogsUseCase = listPaymentErrorLogsUseCase;
        this.unblockCardUseCase = unblockCardUseCase;
    }

    @GetMapping("/blocked-cards")
    public PagedResponse<BlockedCardResponse> listBlockedCards(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @RequestParam Optional<BlockedCardStatus> status,
            @RequestParam Optional<String> last4,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        requireAdmin(account);
        return PagedResponse.from(
                listBlockedCardsUseCase.execute(status, last4, page, size),
                BlockedCardResponse::from);
    }

    @GetMapping("/error-logs")
    public PagedResponse<PaymentErrorLogResponse> listErrorLogs(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @RequestParam Optional<String> last4,
            @RequestParam Optional<String> errorCode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        requireAdmin(account);
        return PagedResponse.from(
                listPaymentErrorLogsUseCase.execute(last4, errorCode, page, size),
                PaymentErrorLogResponse::from);
    }

    @PostMapping("/blocked-cards/{id}/unblock")
    public BlockedCardResponse unblockCard(
            @AuthenticationPrincipal AuthenticatedAccount account,
            @PathVariable UUID id,
            @Valid @RequestBody UnblockCardRequest request) {
        requireAdmin(account);
        BlockedCardView unblocked = unblockCardUseCase.execute(id, account.accountId(), request.reason());
        return BlockedCardResponse.from(unblocked);
    }

    private static void requireAdmin(AuthenticatedAccount account) {
        if (account == null || !ADMIN_ROLE.equals(account.role())) {
            throw new AccessDeniedException("Admin role required.");
        }
    }
}
