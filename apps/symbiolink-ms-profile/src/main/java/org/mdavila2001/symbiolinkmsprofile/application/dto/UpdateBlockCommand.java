package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record UpdateBlockCommand(
        UUID accountId,
        UUID profileId,
        UUID blockId,
        Optional<String> configuration,
        Optional<Boolean> active,
        Optional<Integer> sortOrder) {
}
