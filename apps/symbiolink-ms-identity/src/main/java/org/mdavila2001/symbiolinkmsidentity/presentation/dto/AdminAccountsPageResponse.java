package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import java.util.List;
import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountSummaryPage;

public record AdminAccountsPageResponse(
        List<AdminAccountItemResponse> items, int page, int size, long totalElements, int totalPages) {

    public static AdminAccountsPageResponse from(AccountSummaryPage summaryPage) {
        List<AdminAccountItemResponse> mapped = summaryPage.items().stream()
                .map(AdminAccountItemResponse::from)
                .toList();
        return new AdminAccountsPageResponse(
                mapped, summaryPage.page(), summaryPage.size(), summaryPage.totalElements(), summaryPage.totalPages());
    }
}
