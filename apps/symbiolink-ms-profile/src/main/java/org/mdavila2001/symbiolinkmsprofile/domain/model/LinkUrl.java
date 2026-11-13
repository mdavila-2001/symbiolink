package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.net.URI;
import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;

public record LinkUrl(String value) {

    public static final int MAX_LENGTH = 2048;

    public LinkUrl {
        Objects.requireNonNull(value, "LinkUrl value must not be null");
        String trimmed = value.trim();
        if (trimmed.length() > MAX_LENGTH) {
            throw new InvalidLinkException("Link URL must not exceed 2048 characters");
        }
        try {
            URI uri = URI.create(trimmed);
            String scheme = uri.getScheme();
            if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))) {
                throw new InvalidLinkException("Link URL must use http or https scheme");
            }
            String host = uri.getHost();
            if (host == null || host.isBlank()) {
                throw new InvalidLinkException("Link URL must include a valid host");
            }
        } catch (IllegalArgumentException ex) {
            throw new InvalidLinkException("Invalid link URL format");
        }
        value = trimmed;
    }

    public static LinkUrl of(String raw) {
        return new LinkUrl(raw);
    }
}
