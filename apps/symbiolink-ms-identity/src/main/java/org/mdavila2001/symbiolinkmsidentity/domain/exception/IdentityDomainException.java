package org.mdavila2001.symbiolinkmsidentity.domain.exception;

/** Root of every business-rule violation raised by ms-identity. */
public abstract class IdentityDomainException extends RuntimeException {

    protected IdentityDomainException(String message) {
        super(message);
    }
}
