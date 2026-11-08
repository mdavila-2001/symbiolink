package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** The revocation store could not be reached; logout must fail closed rather than pretend to succeed. */
public final class TokenBlacklistUnavailableException extends IdentityDomainException {

    public TokenBlacklistUnavailableException() {
        super("The session store is unavailable.");
    }
}
