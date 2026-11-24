package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** Raised when pagination parameters fall outside the permitted range. */
public final class InvalidPaginationException extends IdentityDomainException {

    public InvalidPaginationException() {
        super("Pagination parameters must satisfy page >= 0 and 1 <= size <= 100.");
    }
}
