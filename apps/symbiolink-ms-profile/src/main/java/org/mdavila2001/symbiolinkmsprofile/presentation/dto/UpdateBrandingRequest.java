package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateBrandingRequest(@NotNull Boolean hideBranding) {
}
