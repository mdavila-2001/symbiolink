package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class AccountSuspendedException extends IdentityDomainException {

    public AccountSuspendedException() {
        super("This account is suspended.");
    }
}
