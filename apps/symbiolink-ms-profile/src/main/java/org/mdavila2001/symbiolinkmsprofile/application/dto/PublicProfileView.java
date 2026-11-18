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
        List<LinkView> links,
        List<SocialLinkView> socialLinks) {

    public PublicProfileView(
            UUID id,
            String username,
            String displayName,
            String bio,
            String avatarUrl,
            String themeId,
            boolean hideBranding,
            List<LinkView> links) {
        this(id, username, displayName, bio, avatarUrl, themeId, hideBranding, links, List.of());
    }
}
