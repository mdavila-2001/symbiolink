package org.mdavila2001.symbiolinkmsidentity.application.dto;

import java.util.List;
import java.util.Objects;

/** Paginated administrative slice of account summaries. */
public record AccountSummaryPage(List<AccountSummary> items, int page, int size, long totalElements, int totalPages) {

    public AccountSummaryPage {
        items = List.copyOf(Objects.requireNonNull(items, "items"));
    }
}
