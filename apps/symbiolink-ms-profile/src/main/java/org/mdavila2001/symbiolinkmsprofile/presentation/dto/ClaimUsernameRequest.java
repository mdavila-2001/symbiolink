package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;

public record ClaimUsernameRequest(
        @NotBlank(message = "username must not be blank")
        String username) {
}
