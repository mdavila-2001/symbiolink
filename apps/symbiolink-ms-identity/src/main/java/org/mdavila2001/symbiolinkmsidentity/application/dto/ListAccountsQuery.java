package org.mdavila2001.symbiolinkmsidentity.application.dto;

import java.util.Locale;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountFilterException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidPaginationException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountSearchFilter;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

/** Validated pagination and filter query for the administrative account listing. */
public record ListAccountsQuery(
        int page,
        int size,
        Optional<String> searchQuery,
        Optional<AccountStatus> statusFilter) {

    public static final int MAX_PAGE_SIZE = 100;
    public static final int MAX_SEARCH_LENGTH = 128;

    public ListAccountsQuery {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidPaginationException();
        }
        searchQuery = (searchQuery == null ? Optional.<String>empty() : searchQuery)
                .map(String::trim)
                .filter(value -> !value.isEmpty());
        if (searchQuery.isPresent() && searchQuery.get().length() > MAX_SEARCH_LENGTH) {
            throw new InvalidAccountFilterException(
                    "Search query cannot exceed " + MAX_SEARCH_LENGTH + " characters.");
        }
        statusFilter = statusFilter == null ? Optional.empty() : statusFilter;
    }

    public ListAccountsQuery(int page, int size) {
        this(page, size, Optional.empty(), Optional.empty());
    }

    public static Optional<AccountStatus> parseStatusFilter(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank()) {
            return Optional.empty();
        }
        try {
            return Optional.of(AccountStatus.valueOf(rawStatus.trim().toUpperCase(Locale.ROOT)));
        } catch (IllegalArgumentException ex) {
            throw new InvalidAccountFilterException("Unsupported account status filter: " + rawStatus);
        }
    }

    public AccountSearchFilter toFilter() {
        return new AccountSearchFilter(searchQuery, statusFilter);
    }
}
