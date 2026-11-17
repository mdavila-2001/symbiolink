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
        Optional<String> targetUrl) {

    public UpdateLinkCommand {
        title = Objects.requireNonNullElseGet(title, Optional::empty);
        subtitle = Objects.requireNonNullElseGet(subtitle, Optional::empty);
        targetUrl = Objects.requireNonNullElseGet(targetUrl, Optional::empty);
    }
}
