package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;

public record SelectTemplateRequest(@NotBlank String themeId) {
}
