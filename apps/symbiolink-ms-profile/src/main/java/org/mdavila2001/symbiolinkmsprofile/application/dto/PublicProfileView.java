package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.List;
import java.util.UUID;

public record PublicProfileView(
        UUID id,
        String username,
        String displayName,
        String bio,
        String avatarUrl,
        String themeId,
        boolean hideBranding,
        List<LinkView> links) {
}
