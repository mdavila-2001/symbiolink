package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.UUID;

public record CustomTemplateId(UUID value) {

    public CustomTemplateId {
        Objects.requireNonNull(value, "CustomTemplateId must not be null");
    }

    public static CustomTemplateId newId() {
        return new CustomTemplateId(UUID.randomUUID());
    }
}
