package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class InvalidRefreshTokenException extends IdentityDomainException {

    public InvalidRefreshTokenException() {
        super("The refresh token is invalid, expired or already used.");
    }
}
