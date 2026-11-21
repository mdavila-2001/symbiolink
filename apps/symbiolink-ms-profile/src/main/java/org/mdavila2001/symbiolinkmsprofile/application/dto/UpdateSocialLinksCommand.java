package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

public record UpdateSocialLinksCommand(List<SocialLinkItem> items) {

    public UpdateSocialLinksCommand {
        items = List.copyOf(Objects.requireNonNull(items, "socialLinks items must not be null"));
    }

    public record SocialLinkItem(UUID id, String platform, String url) {

        public SocialLinkItem(String platform, String url) {
            this(null, platform, url);
        }
    }
}
