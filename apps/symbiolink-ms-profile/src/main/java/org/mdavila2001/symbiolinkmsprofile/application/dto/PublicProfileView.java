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
        List<SocialLinkView> socialLinks,
        List<BlockView> blocks) {

    public PublicProfileView(
            UUID id,
            String username,
            String displayName,
            String bio,
            String avatarUrl,
            String themeId,
            boolean hideBranding,
            List<LinkView> links) {
        this(id, username, displayName, bio, avatarUrl, themeId, hideBranding, links, List.of(), List.of());
    }

    public PublicProfileView(
            UUID id,
            String username,
            String displayName,
            String bio,
            String avatarUrl,
            String themeId,
            boolean hideBranding,
            List<LinkView> links,
            List<SocialLinkView> socialLinks) {
        this(id, username, displayName, bio, avatarUrl, themeId, hideBranding, links, socialLinks, List.of());
    }
}
