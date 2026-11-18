package org.mdavila2001.symbiolinkmsprofile.application.dto;

import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;

public record SocialLinkView(String platform, String url) {

    public static SocialLinkView fromDomain(SocialLink link) {
        return new SocialLinkView(link.platform().code(), link.url());
    }
}
