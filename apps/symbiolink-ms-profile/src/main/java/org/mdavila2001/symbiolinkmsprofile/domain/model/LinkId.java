package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.UUID;

public record LinkId(UUID value) {

    public LinkId {
        Objects.requireNonNull(value, "LinkId value must not be null");
    }

    public static LinkId newId() {
        return new LinkId(UUID.randomUUID());
    }

    public static LinkId of(UUID value) {
        return new LinkId(value);
    }

    public static LinkId fromString(String raw) {
        Objects.requireNonNull(raw, "LinkId raw string must not be null");
        return new LinkId(UUID.fromString(raw.trim()));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
