package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.net.URI;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;

public record AvatarUrl(String value) {

    public static final int MAX_LENGTH = 1024;
    private static final String MEDIA_FILES_PREFIX = "/api/v1/media/files/";
    private static final String HTTPS_SCHEME = "https";
    private static final String PATH_TRAVERSAL_TOKEN = "..";
    private static final Pattern SAFE_MEDIA_PATH_PATTERN = Pattern.compile(
            "^/api/v1/media/files/[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+/[a-zA-Z0-9._-]+\\.(?:webp|png|jpe?g|gif)$");

    public AvatarUrl {
        Objects.requireNonNull(value, "AvatarUrl value must not be null");
        String trimmed = value.trim();
        validateLengthAndSafeChars(trimmed, MAX_LENGTH, "AvatarUrl");
        if (trimmed.startsWith(MEDIA_FILES_PREFIX)) {
            validateSafeMediaPath(trimmed);
        } else {
            validateHttpsUri(trimmed);
        }
        value = trimmed;
    }

    public static Optional<AvatarUrl> ofOptional(Optional<String> raw) {
        if (raw == null || raw.isEmpty()) {
            return Optional.empty();
        }
        String trimmed = raw.get().trim();
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new AvatarUrl(trimmed));
    }

    public static String requireHttpsUrl(String rawUrl, int maxLength) {
        if (rawUrl == null || rawUrl.isBlank()) {
            throw new InvalidAvatarUrlException("HTTPS URL must not be blank");
        }
        String trimmed = rawUrl.trim();
        validateLengthAndSafeChars(trimmed, maxLength, "URL");
        validateHttpsUri(trimmed);
        return trimmed;
    }

    private static void validateLengthAndSafeChars(String candidate, int maxLength, String fieldName) {
        if (candidate.isEmpty() || candidate.length() > maxLength) {
            throw new InvalidAvatarUrlException(fieldName + " length must be between 1 and " + maxLength);
        }
        if (candidate.contains(PATH_TRAVERSAL_TOKEN) || hasWhitespaceOrControlChars(candidate)) {
            throw new InvalidAvatarUrlException(fieldName + " contains forbidden characters");
        }
    }

    private static boolean hasWhitespaceOrControlChars(String text) {
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (Character.isWhitespace(ch) || Character.isISOControl(ch)) {
                return true;
            }
        }
        return false;
    }

    private static void validateSafeMediaPath(String candidate) {
        if (!SAFE_MEDIA_PATH_PATTERN.matcher(candidate).matches()) {
            throw new InvalidAvatarUrlException("AvatarUrl media file path is malformed");
        }
    }

    private static void validateHttpsUri(String candidate) {
        URI uri = parseUri(candidate);
        String scheme = uri.getScheme();
        if (scheme == null || !scheme.equalsIgnoreCase(HTTPS_SCHEME)) {
            throw new InvalidAvatarUrlException("URL must use https scheme or /api/v1/media/files path");
        }
        if (uri.getUserInfo() != null) {
            throw new InvalidAvatarUrlException("URL must not contain embedded user credentials");
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            throw new InvalidAvatarUrlException("URL must include a valid host");
        }
    }

    private static URI parseUri(String candidate) {
        try {
            return URI.create(candidate);
        } catch (IllegalArgumentException ex) {
            throw new InvalidAvatarUrlException("Invalid URL format");
        }
    }
}
