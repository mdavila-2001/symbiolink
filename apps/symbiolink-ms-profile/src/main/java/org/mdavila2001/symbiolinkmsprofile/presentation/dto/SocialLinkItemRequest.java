package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;

public record SocialLinkItemRequest(
        @JsonAlias({"platform", "sourceCode"}) String platform,
        String url) {
}
