package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;

public record CreateLinkSourceCommand(
        String code,
        String name,
        String category,
        String iconKey,
        Optional<String> iconUrl,
        String baseUrl,
        String urlPlaceholder,
        Optional<String> brandColor,
        int sortOrder) {
}
