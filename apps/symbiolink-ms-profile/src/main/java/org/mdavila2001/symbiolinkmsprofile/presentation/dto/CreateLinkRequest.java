package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotBlank;
import java.util.Optional;

public record CreateLinkRequest(
        @NotBlank String title,
        Optional<String> subtitle,
        @JsonAlias({"url", "targetUrl"}) String targetUrl) {

    public String resolvedUrl() {
        return targetUrl != null ? targetUrl.trim() : "";
    }
}
