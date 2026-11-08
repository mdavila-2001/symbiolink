package org.mdavila2001.symbiolinkmsidentity.domain.exception;

public final class WeakPasswordException extends IdentityDomainException {

    public WeakPasswordException(int minLength, int maxLength) {
        super("The password must have between %d and %d characters.".formatted(minLength, maxLength));
    }
}
