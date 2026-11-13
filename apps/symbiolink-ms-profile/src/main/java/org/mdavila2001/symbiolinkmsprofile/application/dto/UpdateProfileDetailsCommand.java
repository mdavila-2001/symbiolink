package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record UpdateProfileDetailsCommand(
        UUID accountId,
        UUID profileId,
        String displayName,
        Optional<String> bio) {
}
