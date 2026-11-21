package org.mdavila2001.symbiolinkmsprofile.domain.composite;

import java.util.Locale;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidBlockException;

public enum BlockType {
    LINK,
    HEADER,
    SOCIALS_GROUP,
    MEDIA_EMBED,
    CONTACT,
    DIVIDER,
    CONTAINER;

    public boolean isCustomContent() {
        return this == HEADER || this == MEDIA_EMBED || this == CONTACT || this == DIVIDER;
    }

    public static BlockType fromRaw(String rawType) {
        if (rawType == null || rawType.isBlank()) {
            throw new InvalidBlockException("Block type is required");
        }
        try {
            return BlockType.valueOf(rawType.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new InvalidBlockException("Unsupported block type: " + rawType);
        }
    }
}
