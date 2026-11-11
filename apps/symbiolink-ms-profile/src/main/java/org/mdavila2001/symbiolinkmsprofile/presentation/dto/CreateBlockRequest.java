package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Optional;
import java.util.UUID;

public record CreateBlockRequest(
        Optional<UUID> parentBlockId,
        @NotBlank String type,
        int sortOrder,
        String configuration) {
}
