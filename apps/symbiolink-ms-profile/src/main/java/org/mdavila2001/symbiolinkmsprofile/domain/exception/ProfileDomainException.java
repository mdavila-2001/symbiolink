package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public abstract class ProfileDomainException extends RuntimeException {

    protected ProfileDomainException(String message) {
        super(message);
    }
}
