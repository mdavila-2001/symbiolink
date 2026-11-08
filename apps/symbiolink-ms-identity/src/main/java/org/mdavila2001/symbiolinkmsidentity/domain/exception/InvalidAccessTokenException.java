package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class InvalidAccessTokenException extends IdentityDomainException {

    public InvalidAccessTokenException() {
        super("The access token is missing, malformed or does not match the caller.");
    }
}
