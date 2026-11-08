package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** Same message for unknown e-mail and wrong password: no user enumeration. */
public final class InvalidCredentialsException extends IdentityDomainException {

    public InvalidCredentialsException() {
        super("Invalid email or password.");
    }
}
