package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.net.URI;
import java.time.Instant;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidAvatarUrlException;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkSourceException;

public final class LinkSource {

    private static final int MAX_NAME_LENGTH = 80;
    private static final int MAX_ICON_KEY_LENGTH = 64;
    private static final int MAX_URL_LENGTH = 512;
    private static final Pattern ICON_KEY_PATTERN = Pattern.compile("^[a-z0-9][a-z0-9_-]{0,63}$");
    private static final Pattern HEX_COLOR_PATTERN = Pattern.compile("^#[0-9A-Fa-f]{6}$");
    private static final String DEFAULT_BASE_URL = "https://";

    private final UUID id;
    private final LinkSourceCode code;
    private String name;
    private LinkSourceCategory category;
    private String iconKey;
    private Optional<String> iconUrl;
    private String baseUrl;
    private String urlPlaceholder;
    private Optional<String> brandColor;
    private boolean active;
    private int sortOrder;
    private final Instant createdAt;
    private Instant updatedAt;

    public LinkSource(
            UUID id,
            LinkSourceCode code,
            String name,
            LinkSourceCategory category,
            String iconKey,
            Optional<String> iconUrl,
            String baseUrl,
            String urlPlaceholder,
            Optional<String> brandColor,
            boolean active,
            int sortOrder,
            Instant createdAt,
            Instant updatedAt) {
        this.id = Objects.requireNonNull(id, "LinkSource id is required.");
        this.code = Objects.requireNonNull(code, "LinkSource code is required.");
        this.name = normalizeText(name, "name", MAX_NAME_LENGTH);
        this.category = Objects.requireNonNull(category, "LinkSource category is required.");
        this.iconKey = normalizeIconKey(iconKey);
        this.iconUrl = normalizeIconUrl(iconUrl);
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.urlPlaceholder = normalizeText(urlPlaceholder, "urlPlaceholder", MAX_URL_LENGTH);
        this.brandColor = normalizeBrandColor(brandColor);
        this.active = active;
        this.sortOrder = sortOrder;
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt is required.");
        this.updatedAt = Objects.requireNonNull(updatedAt, "updatedAt is required.");
    }

    public static LinkSource create(
            LinkSourceCode code,
            String name,
            LinkSourceCategory category,
            String iconKey,
            Optional<String> iconUrl,
            String baseUrl,
            String urlPlaceholder,
            Optional<String> brandColor,
            int sortOrder,
            Instant now) {
        Instant timestamp = Objects.requireNonNull(now, "now is required.");
        return new LinkSource(
                UUID.randomUUID(),
                code,
                name,
                category,
                iconKey,
                iconUrl,
                baseUrl,
                urlPlaceholder,
                brandColor,
                true,
                sortOrder,
                timestamp,
                timestamp);
    }

    public void updateDetails(
            Optional<String> nextName,
            Optional<LinkSourceCategory> nextCategory,
            Optional<String> nextIconKey,
            Optional<String> nextIconUrl,
            Optional<String> nextBaseUrl,
            Optional<String> nextUrlPlaceholder,
            Optional<String> nextBrandColor,
            Optional<Boolean> nextActive,
            Optional<Integer> nextSortOrder,
            Instant now) {
        nextName.ifPresent(value -> this.name = normalizeText(value, "name", MAX_NAME_LENGTH));
        nextCategory.ifPresent(value -> this.category = Objects.requireNonNull(value));
        nextIconKey.ifPresent(value -> this.iconKey = normalizeIconKey(value));
        if (nextIconUrl != null) {
            this.iconUrl = normalizeIconUrl(nextIconUrl);
        }
        nextBaseUrl.ifPresent(value -> this.baseUrl = normalizeBaseUrl(value));
        nextUrlPlaceholder.ifPresent(value -> this.urlPlaceholder = normalizeText(value, "urlPlaceholder", MAX_URL_LENGTH));
        if (nextBrandColor != null) {
            this.brandColor = normalizeBrandColor(nextBrandColor);
        }
        nextActive.ifPresent(value -> this.active = value);
        nextSortOrder.ifPresent(value -> this.sortOrder = value);
        this.updatedAt = Objects.requireNonNull(now, "now is required.");
    }

    public boolean matchesQuery(String rawQuery) {
        if (rawQuery == null || rawQuery.isBlank()) {
            return true;
        }
        String q = rawQuery.trim().toLowerCase(Locale.ROOT);
        return code.value().contains(q)
                || name.toLowerCase(Locale.ROOT).contains(q)
                || category.name().toLowerCase(Locale.ROOT).contains(q);
    }

    private static String normalizeText(String raw, String field, int maxLength) {
        if (raw == null || raw.isBlank()) {
            throw new InvalidLinkSourceException("Link source " + field + " is required.");
        }
        String trimmed = raw.trim();
        if (trimmed.length() > maxLength) {
            throw new InvalidLinkSourceException("Link source " + field + " exceeds max length " + maxLength);
        }
        return trimmed;
    }

    private static String normalizeIconKey(String rawIconKey) {
        String normalized = normalizeText(rawIconKey, "iconKey", MAX_ICON_KEY_LENGTH).toLowerCase(Locale.ROOT);
        if (!ICON_KEY_PATTERN.matcher(normalized).matches()) {
            throw new InvalidLinkSourceException("Invalid iconKey format: " + rawIconKey);
        }
        return normalized;
    }

    private static Optional<String> normalizeIconUrl(Optional<String> candidate) {
        if (candidate == null || candidate.isEmpty()) {
            return Optional.empty();
        }
        String trimmed = candidate.get().trim();
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        try {
            return Optional.of(new AvatarUrl(trimmed).value());
        } catch (InvalidAvatarUrlException ex) {
            throw new InvalidLinkSourceException("Invalid link source iconUrl: " + ex.getMessage());
        }
    }

    private static String normalizeBaseUrl(String rawBaseUrl) {
        if (rawBaseUrl == null || rawBaseUrl.isBlank()) {
            return DEFAULT_BASE_URL;
        }
        String trimmed = rawBaseUrl.trim();
        if (trimmed.length() > MAX_URL_LENGTH || !trimmed.toLowerCase(Locale.ROOT).startsWith(DEFAULT_BASE_URL)) {
            throw new InvalidLinkSourceException("Link source baseUrl must start with https://");
        }
        if (!DEFAULT_BASE_URL.equals(trimmed)) {
            validateParseableUri(trimmed);
        }
        return trimmed;
    }

    private static void validateParseableUri(String trimmed) {
        try {
            URI uri = URI.create(trimmed);
            if (uri.getHost() == null || uri.getHost().isBlank() || uri.getRawUserInfo() != null) {
                throw new InvalidLinkSourceException("Link source baseUrl must include a safe host.");
            }
        } catch (IllegalArgumentException ex) {
            throw new InvalidLinkSourceException("Malformed link source baseUrl.");
        }
    }

    private static Optional<String> normalizeBrandColor(Optional<String> candidate) {
        if (candidate == null || candidate.isEmpty()) {
            return Optional.empty();
        }
        String trimmed = candidate.get().trim();
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        if (!HEX_COLOR_PATTERN.matcher(trimmed).matches()) {
            throw new InvalidLinkSourceException("brandColor must be a #RRGGBB hex color.");
        }
        return Optional.of(trimmed.toUpperCase(Locale.ROOT));
    }

    public UUID id() {
        return id;
    }

    public LinkSourceCode code() {
        return code;
    }

    public String name() {
        return name;
    }

    public LinkSourceCategory category() {
        return category;
    }

    public String iconKey() {
        return iconKey;
    }

    public Optional<String> iconUrl() {
        return iconUrl;
    }

    public String baseUrl() {
        return baseUrl;
    }

    public String urlPlaceholder() {
        return urlPlaceholder;
    }

    public Optional<String> brandColor() {
        return brandColor;
    }

    public boolean active() {
        return active;
    }

    public int sortOrder() {
        return sortOrder;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
