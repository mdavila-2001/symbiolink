package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.Optional;

/** Optional search and status filters for administrative account queries. */
public record AccountSearchFilter(
        Optional<String> searchQuery,
        Optional<AccountStatus> status) {

    public AccountSearchFilter {
        searchQuery = (searchQuery == null ? Optional.<String>empty() : searchQuery)
                .map(String::trim)
                .filter(value -> !value.isEmpty());
        status = status == null ? Optional.empty() : status;
    }

    public static AccountSearchFilter none() {
        return new AccountSearchFilter(Optional.empty(), Optional.empty());
    }
}
