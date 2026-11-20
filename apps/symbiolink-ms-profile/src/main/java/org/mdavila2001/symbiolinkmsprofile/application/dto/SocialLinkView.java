package org.mdavila2001.symbiolinkmsprofile.application.dto;

import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;

public record SocialLinkView(
        String platform,
        String sourceCode,
        String url,
        String sourceName,
        String iconKey,
        String iconUrl,
        String brandColor) {

    public SocialLinkView(String platform, String url) {
        this(platform, platform, url, null, null, null, null);
    }

    public static SocialLinkView fromDomain(SocialLink link) {
        String code = link.sourceCode().value();
        return new SocialLinkView(code, code, link.url(), null, code, null, null);
    }

    public static SocialLinkView fromDomain(SocialLink link, LinkSource source) {
        if (source == null) {
            return fromDomain(link);
        }
        String code = link.sourceCode().value();
        return new SocialLinkView(
                code,
                code,
                link.url(),
                source.name(),
                source.iconKey(),
                source.iconUrl().orElse(null),
                source.brandColor().orElse(null));
    }
}
