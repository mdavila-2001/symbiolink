package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Optional;
import java.util.UUID;

public record CreateLinkCommand(
        UUID accountId,
        UUID profileId,
        String title,
        Optional<String> subtitle,
        String targetUrl) {
}
