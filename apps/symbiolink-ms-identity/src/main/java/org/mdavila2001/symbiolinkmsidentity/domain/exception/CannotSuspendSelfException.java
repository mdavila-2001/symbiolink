package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** An administrator may not suspend the account that is performing the operation. */
public final class CannotSuspendSelfException extends IdentityDomainException {

    public CannotSuspendSelfException() {
        super("An administrator cannot suspend their own account.");
    }
}
