package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.UUID;

public record ProfileId(UUID value) {

    public ProfileId {
        Objects.requireNonNull(value, "ProfileId value must not be null");
    }

    public static ProfileId newId() {
        return new ProfileId(UUID.randomUUID());
    }
}
