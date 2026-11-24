package org.mdavila2001.symbiolinkmsprofile.domain.exception;

import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class UsernameAlreadyTakenException extends ProfileDomainException {

    private static final String MESSAGE_TEMPLATE =
            "Username '@%s' is already taken.";

    public UsernameAlreadyTakenException(Username username) {
        super(MESSAGE_TEMPLATE.formatted(username.value()));
    }
}
