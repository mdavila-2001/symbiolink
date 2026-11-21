package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import java.util.UUID;

public record SocialLinkItemRequest(
        UUID id,
        @JsonAlias({"platform", "sourceCode"}) String platform,
        String url) {

    public SocialLinkItemRequest(String platform, String url) {
        this(null, platform, url);
    }
}
