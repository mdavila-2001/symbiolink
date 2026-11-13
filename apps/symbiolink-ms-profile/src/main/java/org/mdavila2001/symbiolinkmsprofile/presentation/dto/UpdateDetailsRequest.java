package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Optional;

public record UpdateDetailsRequest(
        @NotBlank String displayName,
        Optional<String> bio) {
}
