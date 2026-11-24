package org.mdavila2001.symbiolinkmsidentity.presentation.controller;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsidentity.application.dto.ListAccountsQuery;
import org.mdavila2001.symbiolinkmsidentity.application.dto.SuspendAccountCommand;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.ListAccountsUseCase;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.ReactivateAccountUseCase;
import org.mdavila2001.symbiolinkmsidentity.application.usecase.SuspendAccountUseCase;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.config.AuthenticatedAccount;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.AccountModerationResponse;
import org.mdavila2001.symbiolinkmsidentity.presentation.dto.AdminAccountsPageResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** ROLE_ADMIN only: SecurityConfig rejects every other caller before a request reaches this class. */
@RestController
@RequestMapping("/api/v1/admin/users")
public class AdminAccountController {

    private final SuspendAccountUseCase suspendAccount;
    private final ReactivateAccountUseCase reactivateAccount;
    private final ListAccountsUseCase listAccounts;

    public AdminAccountController(
            SuspendAccountUseCase suspendAccount,
            ReactivateAccountUseCase reactivateAccount,
            ListAccountsUseCase listAccounts) {
        this.suspendAccount = suspendAccount;
        this.reactivateAccount = reactivateAccount;
        this.listAccounts = listAccounts;
    }

    @GetMapping
    public AdminAccountsPageResponse list(
            @RequestParam(name = "page", defaultValue = "0") int page,
            @RequestParam(name = "size", defaultValue = "20") int size,
            @RequestParam Map<String, String> params) {
        var query = new ListAccountsQuery(
                page,
                size,
                Optional.ofNullable(params.get("q")),
                ListAccountsQuery.parseStatusFilter(params.get("status")));
        return AdminAccountsPageResponse.from(listAccounts.execute(query));
    }

    @PatchMapping("/{id}/suspend")
    public AccountModerationResponse suspend(
            @AuthenticationPrincipal AuthenticatedAccount caller, @PathVariable("id") UUID id) {
        var command = new SuspendAccountCommand(new AccountId(caller.accountId()), new AccountId(id));
        return AccountModerationResponse.from(suspendAccount.execute(command));
    }

    @PatchMapping("/{id}/reactivate")
    public AccountModerationResponse reactivate(@PathVariable("id") UUID id) {
        return AccountModerationResponse.from(reactivateAccount.execute(new AccountId(id)));
    }
}
