package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import jakarta.validation.constraints.NotBlank;

public record RegisterRequest(
        @NotBlank(message = "must not be blank") String email,
        @NotBlank(message = "must not be blank") String password) {

    @Override
    public String toString() {
        return "RegisterRequest[email=" + email + "]";
    }
}
