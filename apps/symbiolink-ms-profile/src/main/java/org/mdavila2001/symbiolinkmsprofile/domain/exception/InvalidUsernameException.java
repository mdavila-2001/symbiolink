package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public final class InvalidUsernameException extends ProfileDomainException {

    private static final String MESSAGE =
            "Username must match ^[a-z0-9_-]{3,30}$ after normalization.";

    public InvalidUsernameException() {
        super(MESSAGE);
    }
}
