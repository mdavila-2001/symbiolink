package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

public record UpdateLinkSourceCommand(
        UUID id,
        Optional<String> name,
        Optional<String> category,
        Optional<String> iconKey,
        Optional<String> iconUrl,
        Optional<String> baseUrl,
        Optional<String> urlPlaceholder,
        Optional<String> brandColor,
        Optional<Boolean> active,
        Optional<Integer> sortOrder) {

    public UpdateLinkSourceCommand {
        name = Objects.requireNonNullElseGet(name, Optional::empty);
        category = Objects.requireNonNullElseGet(category, Optional::empty);
        iconKey = Objects.requireNonNullElseGet(iconKey, Optional::empty);
        baseUrl = Objects.requireNonNullElseGet(baseUrl, Optional::empty);
        urlPlaceholder = Objects.requireNonNullElseGet(urlPlaceholder, Optional::empty);
        active = Objects.requireNonNullElseGet(active, Optional::empty);
        sortOrder = Objects.requireNonNullElseGet(sortOrder, Optional::empty);
    }
}
