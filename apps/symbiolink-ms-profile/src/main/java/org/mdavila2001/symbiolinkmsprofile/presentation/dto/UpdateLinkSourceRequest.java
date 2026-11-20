package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.Optional;

public record UpdateLinkSourceRequest(
        String name,
        String category,
        String iconKey,
        String iconUrl,
        String baseUrl,
        String urlPlaceholder,
        String brandColor,
        Boolean active,
        Integer sortOrder) {

    public Optional<String> optionalName() {
        return Optional.ofNullable(name);
    }

    public Optional<String> optionalCategory() {
        return Optional.ofNullable(category);
    }

    public Optional<String> optionalIconKey() {
        return Optional.ofNullable(iconKey);
    }

    public Optional<String> optionalIconUrl() {
        return iconUrl != null ? Optional.of(iconUrl) : null;
    }

    public Optional<String> optionalBaseUrl() {
        return Optional.ofNullable(baseUrl);
    }

    public Optional<String> optionalUrlPlaceholder() {
        return Optional.ofNullable(urlPlaceholder);
    }

    public Optional<String> optionalBrandColor() {
        return brandColor != null ? Optional.of(brandColor) : null;
    }

    public Optional<Boolean> optionalActive() {
        return Optional.ofNullable(active);
    }

    public Optional<Integer> optionalSortOrder() {
        return Optional.ofNullable(sortOrder);
    }
}
