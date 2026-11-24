package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Locale;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;

public record LinkSourceCode(String value) {

    private static final Pattern CODE_PATTERN = Pattern.compile("^[a-z0-9][a-z0-9_-]{0,63}$");

    public LinkSourceCode {
        if (value == null || value.isBlank()) {
            throw new InvalidLinkSourceException("Link source code is required.");
        }
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(normalized).matches()) {
            throw new InvalidLinkSourceException("Invalid link source code format: " + value);
        }
        value = normalized;
    }

    public static LinkSourceCode of(String rawCode) {
        return new LinkSourceCode(rawCode);
    }

    public String code() {
        return value;
    }
}
