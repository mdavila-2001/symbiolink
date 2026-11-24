package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;

public record SocialLinkResponse(
        UUID id,
        String platform,
        String sourceCode,
        String url,
        String redirectSlug,
        String sourceName,
        String iconKey,
        String iconUrl,
        String brandColor) {

    public static SocialLinkResponse fromView(SocialLinkView view) {
        return new SocialLinkResponse(
                view.id(),
                view.platform(),
                view.sourceCode(),
                view.url(),
                view.redirectSlug(),
                view.sourceName(),
                view.iconKey(),
                view.iconUrl(),
                view.brandColor());
    }
}
