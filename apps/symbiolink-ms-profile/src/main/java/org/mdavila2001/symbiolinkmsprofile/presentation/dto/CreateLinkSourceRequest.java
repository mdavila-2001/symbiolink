package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.Optional;

public record CreateLinkSourceRequest(
        @NotBlank String code,
        @NotBlank String name,
        @NotBlank String category,
        @NotBlank String iconKey,
        String iconUrl,
        String baseUrl,
        @NotBlank String urlPlaceholder,
        String brandColor,
        Integer sortOrder) {

    public Optional<String> optionalIconUrl() {
        return Optional.ofNullable(iconUrl);
    }

    public Optional<String> optionalBrandColor() {
        return Optional.ofNullable(brandColor);
    }

    public int resolvedSortOrder() {
        return sortOrder != null ? sortOrder : 0;
    }
}
