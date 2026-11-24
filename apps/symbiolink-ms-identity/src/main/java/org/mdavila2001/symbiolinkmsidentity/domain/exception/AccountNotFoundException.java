package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class AccountNotFoundException extends IdentityDomainException {

    public AccountNotFoundException() {
        super("The account does not exist.");
    }
}
