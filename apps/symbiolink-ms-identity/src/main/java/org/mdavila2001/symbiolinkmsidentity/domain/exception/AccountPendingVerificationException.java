package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class AccountPendingVerificationException extends IdentityDomainException {

    public AccountPendingVerificationException() {
        super("This account has not been verified yet.");
    }
}
