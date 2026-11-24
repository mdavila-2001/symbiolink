package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** Raised when administrative filter parameters (such as account status) are invalid. */
public final class InvalidAccountFilterException extends IdentityDomainException {

    public InvalidAccountFilterException(String message) {
        super(message);
    }
}
