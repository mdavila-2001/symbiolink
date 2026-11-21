package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidSocialLinkException;

public record SocialLink(UUID id, LinkSourceCode sourceCode, String url) {

    public static final int MAX_SOCIAL_LINKS = 8;
    private static final int MAX_URL_LENGTH = 512;
    private static final String REQUIRED_SCHEME = "https";

    public SocialLink {
        id = id != null ? id : UUID.randomUUID();
        Objects.requireNonNull(sourceCode, "Social platform source code must not be null");
        url = validateHttpsUrl(url);
    }

    public SocialLink(LinkSourceCode sourceCode, String url) {
        this(UUID.randomUUID(), sourceCode, url);
    }

    public static SocialLink of(String rawPlatform, String rawUrl) {
        return of(null, rawPlatform, rawUrl);
    }

    public static SocialLink of(UUID id, String rawPlatform, String rawUrl) {
        try {
            return new SocialLink(id, LinkSourceCode.of(rawPlatform), rawUrl);
        } catch (InvalidLinkSourceException ex) {
            throw new InvalidSocialLinkException(ex.getMessage());
        }
    }

    public static UUID deterministicLegacyId(LinkSourceCode code, String url) {
        String key = code.value() + "|" + (url == null ? "" : url.trim());
        return UUID.nameUUIDFromBytes(key.getBytes(StandardCharsets.UTF_8));
    }

    public LinkSourceCode platform() {
        return sourceCode;
    }

    public static List<SocialLink> validateCollection(List<SocialLink> links) {
        Objects.requireNonNull(links, "socialLinks must not be null");
        if (links.size() > MAX_SOCIAL_LINKS) {
            throw new InvalidSocialLinkException(
                    "Maximum of " + MAX_SOCIAL_LINKS + " social links exceeded.");
        }
        return List.copyOf(links);
    }

    private static String validateHttpsUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new InvalidSocialLinkException("Social link URL is required.");
        }
        String trimmed = rawUrl.trim();
        if (trimmed.length() > MAX_URL_LENGTH || containsWhitespace(trimmed)) {
            throw new InvalidSocialLinkException("Invalid social link URL length or characters.");
        }
        URI parsed = parseUri(trimmed);
        if (!REQUIRED_SCHEME.equalsIgnoreCase(parsed.getScheme())) {
            throw new InvalidSocialLinkException("Social link URL must use https scheme.");
        }
        requireHostWithoutCredentials(parsed);
        return trimmed;
    }

    /** `https://github.com@evil.com` muestra un dominio y navega a otro: se rechaza todo userinfo. */
    private static void requireHostWithoutCredentials(URI parsed) {
        if (parsed.getHost() == null || parsed.getHost().isBlank()) {
            throw new InvalidSocialLinkException("Social link URL must include a valid host.");
        }
        if (parsed.getRawUserInfo() != null) {
            throw new InvalidSocialLinkException("Social link URL must not embed credentials.");
        }
    }

    private static boolean containsWhitespace(String value) {
        for (int i = 0; i < value.length(); i++) {
            if (Character.isWhitespace(value.charAt(i))) {
                return true;
            }
        }
        return false;
    }

    private static URI parseUri(String value) {
        try {
            return URI.create(value);
        } catch (IllegalArgumentException ex) {
            throw new InvalidSocialLinkException("Malformed social link URL.");
        }
    }
}
