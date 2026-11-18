package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import org.mdavila2001.symbiolinkmsprofile.application.dto.SocialLinkView;

public record SocialLinkResponse(String platform, String url) {

    public static SocialLinkResponse fromView(SocialLinkView view) {
        return new SocialLinkResponse(view.platform(), view.url());
    }
}
