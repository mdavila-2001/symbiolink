package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.List;
import java.util.Objects;

/** Framework-free paginated slice of accounts ordered deterministically. */
public record AccountPage(List<Account> items, int page, int size, long totalElements, int totalPages) {

    public AccountPage {
        items = List.copyOf(Objects.requireNonNull(items, "items"));
    }
}
