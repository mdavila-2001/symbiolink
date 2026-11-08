package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class InvalidEmailException extends IdentityDomainException {

    public InvalidEmailException() {
        super("The email address is not valid.");
    }
}
