package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSource;
import org.mdavila2001.symbiolinkmsprofile.domain.model.LinkSourceCode;
import org.mdavila2001.symbiolinkmsprofile.domain.model.SocialLink;

public record SocialLinkView(
        UUID id,
        String platform,
        String sourceCode,
        String url,
        String redirectSlug,
        String sourceName,
        String iconKey,
        String iconUrl,
        String brandColor) {

    public SocialLinkView(String platform, String url) {
        this(
                SocialLink.deterministicLegacyId(LinkSourceCode.of(platform), url),
                platform,
                platform,
                url,
                "/go/" + SocialLink.deterministicLegacyId(LinkSourceCode.of(platform), url),
                null,
                null,
                null,
                null);
    }

    public static SocialLinkView fromDomain(SocialLink link) {
        String code = link.sourceCode().value();
        return new SocialLinkView(
                link.id(),
                code,
                code,
                link.url(),
                "/go/" + link.id(),
                null,
                code,
                null,
                null);
    }

    public static SocialLinkView fromDomain(SocialLink link, LinkSource source) {
        if (source == null) {
            return fromDomain(link);
        }
        String code = link.sourceCode().value();
        return new SocialLinkView(
                link.id(),
                code,
                code,
                link.url(),
                "/go/" + link.id(),
                source.name(),
                source.iconKey(),
                source.iconUrl().orElse(null),
                source.brandColor().orElse(null));
    }
}
