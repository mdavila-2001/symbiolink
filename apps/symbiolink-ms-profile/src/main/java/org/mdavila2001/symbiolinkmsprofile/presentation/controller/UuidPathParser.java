package org.mdavila2001.symbiolinkmsprofile.presentation.controller;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.ProfileAccessDeniedException;

final class UuidPathParser {

    private UuidPathParser() {
    }

    static UUID parseOrDeny(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException ex) {
            throw new ProfileAccessDeniedException();
        }
    }
}
