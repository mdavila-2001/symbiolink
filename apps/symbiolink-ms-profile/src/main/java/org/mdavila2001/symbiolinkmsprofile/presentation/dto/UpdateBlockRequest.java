package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.Optional;

public record UpdateBlockRequest(
        Optional<String> configuration,
        Optional<Boolean> active,
        Optional<Integer> sortOrder) {

    public UpdateBlockRequest {
        configuration = configuration == null ? Optional.empty() : configuration;
        active = active == null ? Optional.empty() : active;
        sortOrder = sortOrder == null ? Optional.empty() : sortOrder;
    }
}
