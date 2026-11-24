package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Arrays;
import java.util.Locale;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;

public enum LinkSourceCategory {
    SOCIAL,
    PORTFOLIO,
    DEV,
    MUSIC,
    DESIGN,
    VIDEO,
    MESSAGING,
    OTHER;

    public static LinkSourceCategory fromRaw(String rawCategory) {
        if (rawCategory == null || rawCategory.isBlank()) {
            throw new InvalidLinkSourceException("Link source category is required.");
        }
        String normalized = rawCategory.trim().toUpperCase(Locale.ROOT);
        return Arrays.stream(values())
                .filter(candidate -> candidate.name().equals(normalized))
                .findFirst()
                .orElseThrow(() -> new InvalidLinkSourceException(
                        "Unsupported link source category: " + rawCategory));
    }
}
