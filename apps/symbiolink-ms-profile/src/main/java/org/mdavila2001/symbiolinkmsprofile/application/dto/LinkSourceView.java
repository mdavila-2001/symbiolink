package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;

public record LinkSourceView(
        UUID id,
        String code,
        String name,
        String category,
        String iconKey,
        String iconUrl,
        String baseUrl,
        String urlPlaceholder,
        String brandColor,
        boolean active,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt) {

    public static LinkSourceView fromDomain(LinkSource source) {
        return new LinkSourceView(
                source.id(),
                source.code().value(),
                source.name(),
                source.category().name(),
                source.iconKey(),
                source.iconUrl().orElse(null),
                source.baseUrl(),
                source.urlPlaceholder(),
                source.brandColor().orElse(null),
                source.active(),
                source.sortOrder(),
                source.createdAt(),
                source.updatedAt());
    }
}
