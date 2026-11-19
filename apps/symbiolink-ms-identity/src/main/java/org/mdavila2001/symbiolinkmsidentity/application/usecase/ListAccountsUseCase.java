package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import java.util.List;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummary;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummaryPage;
import org.mdavila2001.symbiolinkmsidentity.application.dto.ListAccountsQuery;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountPage;
import org.mdavila2001.symbiolinkmsidentity.domain.port.AccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Lists accounts for administration with masked emails and deterministic pagination. */
@Service
public class ListAccountsUseCase {

    private final AccountRepository accounts;

    public ListAccountsUseCase(AccountRepository accounts) {
        this.accounts = accounts;
    }

    @Transactional(readOnly = true)
    public AccountSummaryPage execute(ListAccountsQuery query) {
        AccountPage page = accounts.findPage(query.page(), query.size(), query.toFilter());
        List<AccountSummary> summaries = page.items().stream()
                .map(ListAccountsUseCase::toSummary)
                .toList();
        return new AccountSummaryPage(summaries, page.page(), page.size(), page.totalElements(), page.totalPages());
    }

    private static AccountSummary toSummary(Account account) {
        return new AccountSummary(
                account.id(),
                account.email().masked(),
                account.role(),
                account.status(),
                account.createdAt());
    }
}
