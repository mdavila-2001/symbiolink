package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.UUID;

public record ClaimUsernameCommand(UUID profileId, UUID accountId, String rawUsername) {

    public ClaimUsernameCommand {
        Objects.requireNonNull(profileId, "profileId must not be null");
        Objects.requireNonNull(accountId, "accountId must not be null");
        Objects.requireNonNull(rawUsername, "rawUsername must not be null");
    }
}
