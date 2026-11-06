package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.Size;
import java.util.Optional;

public record CreateProfileRequest(
        @Size(max = MAX_DISPLAY_NAME_LENGTH, message = "displayName must not exceed 128 characters")
        String displayName) {

    public static final int MAX_DISPLAY_NAME_LENGTH = 128;

    public Optional<String> optionalDisplayName() {
        return Optional.ofNullable(displayName);
    }
}
