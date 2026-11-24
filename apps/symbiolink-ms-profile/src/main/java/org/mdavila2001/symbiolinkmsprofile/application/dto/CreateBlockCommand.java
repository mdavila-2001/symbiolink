package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

public record CreateBlockCommand(
        UUID accountId,
        UUID profileId,
        Optional<UUID> parentBlockId,
        String type,
        int sortOrder,
        String configuration) {

    public CreateBlockCommand {
        Objects.requireNonNull(accountId, "accountId must not be null");
        Objects.requireNonNull(profileId, "profileId must not be null");
        Objects.requireNonNull(parentBlockId, "parentBlockId must not be null");
    }
}
