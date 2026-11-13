package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import java.util.Optional;

public record UpdateLinkRequest(
        Optional<String> title,
        Optional<String> subtitle,
        @JsonAlias({"url", "targetUrl"}) Optional<String> targetUrl) {
}
