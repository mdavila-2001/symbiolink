package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import java.util.Optional;

public record CreateLinkRequest(
        @NotBlank String title,
        Optional<String> subtitle,
        @JsonAlias({"url", "targetUrl"}) String targetUrl,
        Optional<String> sourceCode,
        Optional<String> iconKey) {

    public CreateLinkRequest(String title, Optional<String> subtitle, String targetUrl) {
        this(title, subtitle, targetUrl, Optional.empty(), Optional.empty());
    }

    public String resolvedUrl() {
        return targetUrl != null ? targetUrl.trim() : "";
    }
}
