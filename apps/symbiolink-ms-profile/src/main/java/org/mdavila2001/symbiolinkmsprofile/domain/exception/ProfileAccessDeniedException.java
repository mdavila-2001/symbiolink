package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import java.util.UUID;

public final class ProfileAccessDeniedException extends ProfileDomainException {

    private static final String MESSAGE =
            "Access denied: profile does not exist or does not belong to the authenticated account.";

    public ProfileAccessDeniedException() {
        super(MESSAGE);
    }

    public ProfileAccessDeniedException(UUID accountId, UUID profileId) {
        super(MESSAGE);
    }
}
