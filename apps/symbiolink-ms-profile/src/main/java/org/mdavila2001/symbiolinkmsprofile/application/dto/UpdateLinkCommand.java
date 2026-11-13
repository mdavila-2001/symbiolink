package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record UpdateLinkCommand(
        UUID accountId,
        UUID profileId,
        UUID linkId,
        Optional<String> title,
        Optional<String> subtitle,
        Optional<String> targetUrl) {
}
