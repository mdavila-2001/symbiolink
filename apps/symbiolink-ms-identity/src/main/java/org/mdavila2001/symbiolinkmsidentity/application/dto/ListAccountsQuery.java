package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidPaginationException;

/** Validated pagination query for the administrative account listing. */
public record ListAccountsQuery(int page, int size) {

    public static final int MAX_PAGE_SIZE = 100;

    public ListAccountsQuery {
        if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
            throw new InvalidPaginationException();
        }
    }
}
