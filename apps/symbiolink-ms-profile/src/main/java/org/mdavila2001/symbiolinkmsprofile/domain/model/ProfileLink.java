package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.Objects;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidLinkException;

public final class ProfileLink {

    private static final int MAX_SUBTITLE_LENGTH = 160;

    private final LinkId id;
    private final ProfileId profileId;
    private LinkTitle title;
    private Optional<String> subtitle;
    private LinkUrl url;
    private Optional<String> iconUrl;
    private int sortOrder;
    private boolean active;

    public ProfileLink(
            LinkId id,
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            Optional<String> iconUrl,
            int sortOrder,
            boolean active) {
        this.id = Objects.requireNonNull(id, "LinkId must not be null");
        this.profileId = Objects.requireNonNull(profileId, "ProfileId must not be null");
        this.title = Objects.requireNonNull(title, "LinkTitle must not be null");
        this.subtitle = normalizeSubtitle(Objects.requireNonNull(subtitle, "subtitle must not be null"));
        this.url = Objects.requireNonNull(url, "LinkUrl must not be null");
        this.iconUrl = Objects.requireNonNull(iconUrl, "iconUrl must not be null");
        this.sortOrder = sortOrder;
        this.active = active;
    }

    public static ProfileLink create(
            ProfileId profileId,
            LinkTitle title,
            Optional<String> subtitle,
            LinkUrl url,
            int sortOrder) {
        return new ProfileLink(
                LinkId.newId(),
                profileId,
                title,
                subtitle,
                url,
                Optional.empty(),
                sortOrder,
                true);
    }

    public void update(LinkTitle newTitle, Optional<String> newSubtitle, LinkUrl newUrl) {
        this.title = Objects.requireNonNull(newTitle, "newTitle must not be null");
        this.subtitle = normalizeSubtitle(Objects.requireNonNull(newSubtitle, "newSubtitle must not be null"));
        this.url = Objects.requireNonNull(newUrl, "newUrl must not be null");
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

    public int sortOrder() {
        return sortOrder;
    }

    public boolean isActive() {
        return active;
    }
}
