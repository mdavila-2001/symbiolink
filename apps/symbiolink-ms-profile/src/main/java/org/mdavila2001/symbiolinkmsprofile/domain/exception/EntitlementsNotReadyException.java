package org.mdavila2001.symbiolinkmsprofile.domain.exception;

public final class EntitlementsNotReadyException extends ProfileDomainException {

    private static final String MESSAGE =
            "Account entitlements projection is not ready yet. Please retry shortly.";

    public EntitlementsNotReadyException() {
        super(MESSAGE);
    }
}
