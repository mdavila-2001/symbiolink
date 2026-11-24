package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;

public final class ProfileLink {

    private static final int MAX_SUBTITLE_LENGTH = 160;
    private static final Pattern METADATA_CODE_PATTERN = Pattern.compile("^[a-z0-9][a-z0-9_-]{0,63}$");

    private final LinkId id;
    private final ProfileId profileId;
    private LinkTitle title;
    private Optional<String> subtitle;
    private LinkUrl url;
    private Optional<String> iconUrl;
    private Optional<String> sourceCode;
    private Optional<String> iconKey;
    private int sortOrder;
    private boolean active;
    private Optional<Instant> scheduleStart;
    private Optional<Instant> scheduleEnd;

    public ProfileLink(
            LinkId id,
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            Optional<String> iconUrl,
            int sortOrder,
            boolean active) {
        this(
                id,
                profileId,
                title,
                subtitle,
                url,
                iconUrl,
                sortOrder,
                active,
                Optional.empty(),
                Optional.empty());
    }

    public ProfileLink(
            LinkId id,
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            Optional<String> iconUrl,
            int sortOrder,
            boolean active,
            Optional<Instant> scheduleStart,
            Optional<Instant> scheduleEnd) {
        this(
                id,
                profileId,
                title,
                subtitle,
                url,
                iconUrl,
                Optional.empty(),
                Optional.empty(),
                sortOrder,
                active,
                scheduleStart,
                scheduleEnd);
    }

    public ProfileLink(
            LinkId id,
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            Optional<String> iconUrl,
            Optional<String> sourceCode,
            Optional<String> iconKey,
            int sortOrder,
            boolean active,
            Optional<Instant> scheduleStart,
            Optional<Instant> scheduleEnd) {
        this.id = Objects.requireNonNull(id, "LinkId must not be null");
        this.profileId = Objects.requireNonNull(profileId, "ProfileId must not be null");
        this.title = Objects.requireNonNull(title, "LinkTitle must not be null");
        this.subtitle = normalizeSubtitle(Objects.requireNonNull(subtitle, "subtitle must not be null"));
        this.url = Objects.requireNonNull(url, "LinkUrl must not be null");
        this.iconUrl = Objects.requireNonNull(iconUrl, "iconUrl must not be null");
        this.sourceCode = normalizeMetadataCode(Objects.requireNonNull(sourceCode, "sourceCode must not be null"));
        this.iconKey = normalizeMetadataCode(Objects.requireNonNull(iconKey, "iconKey must not be null"));
        this.sortOrder = sortOrder;
        this.active = active;
        validateScheduleRange(
                Objects.requireNonNull(scheduleStart, "scheduleStart must not be null"),
                Objects.requireNonNull(scheduleEnd, "scheduleEnd must not be null"));
        this.scheduleStart = scheduleStart;
        this.scheduleEnd = scheduleEnd;
    }

    public static ProfileLink create(
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            int sortOrder) {
        return create(profileId, title, subtitle, url, Optional.empty(), Optional.empty(), Optional.empty(), sortOrder);
    }

    public static ProfileLink create(
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            Optional<String> iconUrl,
            Optional<String> sourceCode,
            Optional<String> iconKey,
            int sortOrder) {
        return new ProfileLink(
                LinkId.newId(),
                profileId,
                title,
                subtitle,
                url,
                iconUrl,
                sourceCode,
                iconKey,
                sortOrder,
                true,
                Optional.empty(),
                Optional.empty());
    }

    public void update(LinkTitle newTitle, Optional<String> newSubtitle, LinkUrl newUrl) {
        this.title = Objects.requireNonNull(newTitle, "newTitle must not be null");
        this.subtitle = normalizeSubtitle(Objects.requireNonNull(newSubtitle, "newSubtitle must not be null"));
        this.url = Objects.requireNonNull(newUrl, "newUrl must not be null");
    }

    public void updateSourceMetadata(
            Optional<String> newSourceCode,
            Optional<String> newIconKey,
            Optional<String> newIconUrl) {
        this.sourceCode = normalizeMetadataCode(Objects.requireNonNull(newSourceCode, "newSourceCode must not be null"));
        this.iconKey = normalizeMetadataCode(Objects.requireNonNull(newIconKey, "newIconKey must not be null"));
        this.iconUrl = Objects.requireNonNull(newIconUrl, "newIconUrl must not be null");
    }

    private static Optional<String> normalizeMetadataCode(Optional<String> raw) {
        if (raw.isEmpty()) {
            return Optional.empty();
        }
        String trimmed = raw.get().trim().toLowerCase(java.util.Locale.ROOT);
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        if (!METADATA_CODE_PATTERN.matcher(trimmed).matches()) {
            throw new InvalidLinkException("Link source code and icon key must be 1-64 chars of a-z, 0-9, _ or -.");
        }
        return Optional.of(trimmed);
    }

    private static Optional<String> normalizeSubtitle(Optional<String> rawSubtitle) {
        if (rawSubtitle.isEmpty()) {
            return Optional.empty();
        }
        String trimmed = rawSubtitle.get().trim();
        if (trimmed.isEmpty()) {
            return Optional.empty();
        }
        if (trimmed.length() > MAX_SUBTITLE_LENGTH) {
            throw new InvalidLinkException("Link subtitle must be at most " + MAX_SUBTITLE_LENGTH + " characters");
        }
        return Optional.of(trimmed);
    }

    public void activate() {
        this.active = true;
    }

    public void deactivate() {
        this.active = false;
    }

    public void reorder(int newSortOrder) {
        this.sortOrder = newSortOrder;
    }

    public void schedule(Optional<Instant> start, Optional<Instant> end) {
        Optional<Instant> validatedStart = Objects.requireNonNull(start, "scheduleStart must not be null");
        Optional<Instant> validatedEnd = Objects.requireNonNull(end, "scheduleEnd must not be null");
        validateScheduleRange(validatedStart, validatedEnd);
        this.scheduleStart = validatedStart;
        this.scheduleEnd = validatedEnd;
    }

    public boolean hasSchedule() {
        return scheduleStart.isPresent() || scheduleEnd.isPresent();
    }

    public void clearSchedule() {
        this.scheduleStart = Optional.empty();
        this.scheduleEnd = Optional.empty();
    }

    public boolean isVisibleAt(Instant now) {
        Objects.requireNonNull(now, "now must not be null");
        if (!active) {
            return false;
        }
        boolean afterStart = scheduleStart.map(start -> !now.isBefore(start)).orElse(true);
        boolean beforeEnd = scheduleEnd.map(end -> !now.isAfter(end)).orElse(true);
        return afterStart && beforeEnd;
    }

    private static void validateScheduleRange(Optional<Instant> start, Optional<Instant> end) {
        if (start.isPresent() && end.isPresent() && end.get().isBefore(start.get())) {
            throw new InvalidLinkException("scheduleEnd must not be before scheduleStart");
        }
    }

    public LinkId id() {
        return id;
    }

    public ProfileId profileId() {
        return profileId;
    }

    public LinkTitle title() {
        return title;
    }

    public Optional<String> subtitle() {
        return subtitle;
    }

    public LinkUrl url() {
        return url;
    }

    public Optional<String> iconUrl() {
        return iconUrl;
    }

    public Optional<String> sourceCode() {
        return sourceCode;
    }

    public Optional<String> iconKey() {
        return iconKey;
    }

    public int sortOrder() {
        return sortOrder;
    }

    public boolean isActive() {
        return active;
    }

    public Optional<Instant> scheduleStart() {
        return scheduleStart;
    }

    public Optional<Instant> scheduleEnd() {
        return scheduleEnd;
    }
}
