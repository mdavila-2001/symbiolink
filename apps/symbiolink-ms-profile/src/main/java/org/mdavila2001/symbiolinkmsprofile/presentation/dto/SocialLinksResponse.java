package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.List;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;

public record SocialLinksResponse(UUID profileId, List<SocialLinkResponse> socialLinks) {

    public static SocialLinksResponse fromViews(UUID profileId, List<SocialLinkView> views) {
        return new SocialLinksResponse(
                profileId,
                views.stream().map(SocialLinkResponse::fromView).toList());
    }
}
