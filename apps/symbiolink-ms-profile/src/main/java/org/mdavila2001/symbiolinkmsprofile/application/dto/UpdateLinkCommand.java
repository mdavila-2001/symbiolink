package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

public record UpdateLinkCommand(
        UUID accountId,
        UUID profileId,
        UUID linkId,
        Optional<String> title,
        Optional<String> subtitle,
        Optional<String> targetUrl,
        Optional<String> sourceCode,
        Optional<String> iconKey) {

    public UpdateLinkCommand {
        title = Objects.requireNonNullElseGet(title, Optional::empty);
        subtitle = Objects.requireNonNullElseGet(subtitle, Optional::empty);
        targetUrl = Objects.requireNonNullElseGet(targetUrl, Optional::empty);
        sourceCode = Objects.requireNonNullElseGet(sourceCode, Optional::empty);
        iconKey = Objects.requireNonNullElseGet(iconKey, Optional::empty);
    }

    public UpdateLinkCommand(
            UUID accountId,
            UUID profileId,
            UUID linkId,
            Optional<String> title,
            Optional<String> subtitle,
            Optional<String> targetUrl) {
        this(
                accountId,
                profileId,
                linkId,
                title,
                subtitle,
                targetUrl,
                Optional.empty(),
                Optional.empty());
    }
}
