package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;

public record LinkTitle(String value) {

    public static final int MIN_LENGTH = 1;
    public static final int MAX_LENGTH = 128;

    public LinkTitle {
        Objects.requireNonNull(value, "LinkTitle value must not be null");
        String trimmed = value.trim();
        if (trimmed.length() < MIN_LENGTH || trimmed.length() > MAX_LENGTH) {
            throw new InvalidLinkException("Link title must be between 1 and 128 characters");
        }
        value = trimmed;
    }

    public static LinkTitle of(String raw) {
        return new LinkTitle(raw);
    }
}
