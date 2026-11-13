package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.UUID;

public record ReorderLinksRequest(
        @NotNull(message = "linkIds must not be null")
        @NotEmpty(message = "linkIds must not be empty")
        List<@NotNull(message = "linkIds entries must not be null") UUID> linkIds) {
}
