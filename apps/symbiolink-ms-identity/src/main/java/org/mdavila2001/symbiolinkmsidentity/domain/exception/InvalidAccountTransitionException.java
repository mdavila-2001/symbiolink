package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** The lifecycle status of the account does not allow the requested moderation transition. */
public final class InvalidAccountTransitionException extends IdentityDomainException {

    public InvalidAccountTransitionException() {
        super("The account status does not allow this moderation action.");
    }
}
