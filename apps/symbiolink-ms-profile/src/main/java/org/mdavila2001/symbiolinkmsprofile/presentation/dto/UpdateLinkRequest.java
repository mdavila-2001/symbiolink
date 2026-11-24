package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import java.util.Optional;

public record UpdateLinkRequest(
        Optional<String> title,
        Optional<String> subtitle,
        @JsonAlias({"url", "targetUrl"}) Optional<String> targetUrl,
        Optional<String> sourceCode,
        Optional<String> iconKey) {

    public UpdateLinkRequest(Optional<String> title, Optional<String> subtitle, Optional<String> targetUrl) {
        this(title, subtitle, targetUrl, Optional.empty(), Optional.empty());
    }
}
