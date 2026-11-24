package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.time.Instant;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.LinkSourceView;

public record LinkSourceResponse(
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

    public static LinkSourceResponse fromView(LinkSourceView view) {
        return new LinkSourceResponse(
                view.id(),
                view.code(),
                view.name(),
                view.category(),
                view.iconKey(),
                view.iconUrl(),
                view.baseUrl(),
                view.urlPlaceholder(),
                view.brandColor(),
                view.active(),
                view.sortOrder(),
                view.createdAt(),
                view.updatedAt());
    }
}
