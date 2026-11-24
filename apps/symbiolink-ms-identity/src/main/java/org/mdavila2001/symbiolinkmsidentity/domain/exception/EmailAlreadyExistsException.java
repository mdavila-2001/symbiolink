package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class EmailAlreadyExistsException extends IdentityDomainException {

    public EmailAlreadyExistsException() {
        super("An account with this email already exists.");
    }
}
