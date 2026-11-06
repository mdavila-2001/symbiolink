package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Locale;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidUsernameException;

public record Username(String value) {

    private static final Pattern VALID_PATTERN = Pattern.compile("^[a-z0-9_-]{3,30}$");

    public Username {
        if (value == null || !VALID_PATTERN.matcher(value).matches()) {
            throw new InvalidUsernameException();
        }
    }

    public static Username of(String raw) {
        if (raw == null) {
            throw new InvalidUsernameException();
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        return new Username(normalized);
    }
}
