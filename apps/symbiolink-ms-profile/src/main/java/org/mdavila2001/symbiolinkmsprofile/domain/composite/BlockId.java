package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Objects;
import java.util.UUID;

public record BlockId(UUID value) {

    public BlockId {
        Objects.requireNonNull(value, "BlockId value must not be null");
    }

    public static BlockId newId() {
        return new BlockId(UUID.randomUUID());
    }

    public static BlockId of(UUID value) {
        return new BlockId(value);
    }

    public static BlockId fromString(String raw) {
        Objects.requireNonNull(raw, "BlockId raw string must not be null");
        return new BlockId(UUID.fromString(raw.trim()));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
