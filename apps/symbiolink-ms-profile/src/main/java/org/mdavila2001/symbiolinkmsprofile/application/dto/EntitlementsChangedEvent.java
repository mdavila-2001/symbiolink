package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.UUID;

public record EntitlementsChangedEvent(
        UUID accountId,
        String tier,
        int maxProfiles,
        int maxActiveLinks) {
}
