package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

public record CreateLinkCommand(
        UUID accountId,
        UUID profileId,
        String title,
        Optional<String> subtitle,
        String targetUrl,
        Optional<String> sourceCode,
        Optional<String> iconKey) {

    public CreateLinkCommand {
        subtitle = Objects.requireNonNullElseGet(subtitle, Optional::empty);
        sourceCode = Objects.requireNonNullElseGet(sourceCode, Optional::empty);
        iconKey = Objects.requireNonNullElseGet(iconKey, Optional::empty);
    }

    public CreateLinkCommand(
            UUID accountId,
            UUID profileId,
            String title,
            Optional<String> subtitle,
            String targetUrl) {
        this(accountId, profileId, title, subtitle, targetUrl, Optional.empty(), Optional.empty());
    }
}
