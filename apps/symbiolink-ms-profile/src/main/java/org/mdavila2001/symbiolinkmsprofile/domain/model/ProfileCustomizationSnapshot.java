package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Optional;

public record ProfileCustomizationSnapshot(
        Optional<String> bio,
        Optional<String> avatarUrl,
        String themeId,
        boolean hideBranding) {
}
