package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;

public record SocialLinkResponse(
        String platform,
        String sourceCode,
        String url,
        String sourceName,
        String iconKey,
        String iconUrl,
        String brandColor) {

    public static SocialLinkResponse fromView(SocialLinkView view) {
        return new SocialLinkResponse(
                view.platform(),
                view.sourceCode(),
                view.url(),
                view.sourceName(),
                view.iconKey(),
                view.iconUrl(),
                view.brandColor());
    }
}
