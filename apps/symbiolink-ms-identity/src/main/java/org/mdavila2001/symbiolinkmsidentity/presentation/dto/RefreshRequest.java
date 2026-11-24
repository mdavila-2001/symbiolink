package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import jakarta.validation.constraints.NotBlank;

public record RefreshRequest(@NotBlank(message = "must not be blank") String refreshToken) {

    @Override
    public String toString() {
        return "RefreshRequest[redacted]";
    }
}
