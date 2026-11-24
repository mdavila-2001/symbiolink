package org.mdavila2001.symbiolinkmsprofile.application.dto;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class ProfileView {

    private final UUID id;
    private final Optional<String> username;
    private final String displayName;
    private final Optional<String> bio;
    private final Optional<String> avatarUrl;
    private final String themeId;
    private final Optional<UUID> customTemplateId;
    private final boolean hideBranding;
    private final String status;

    private ProfileView(Profile profile) {
        this.id = profile.id().value();
        this.username = profile.username().map(Username::value);
        this.displayName = profile.displayName().value();
        this.bio = profile.bio();
        this.avatarUrl = profile.avatarUrl();
        this.themeId = profile.themeId();
        this.customTemplateId = profile.customTemplateId().map(CustomTemplateId::value);
        this.hideBranding = profile.isHideBranding();
        this.status = profile.status().name();
    }

    public static ProfileView from(Profile profile) {
        Objects.requireNonNull(profile, "profile must not be null");
        return new ProfileView(profile);
    }

    public UUID id() {
        return id;
    }

    public Optional<String> username() {
        return username;
    }

    public String displayName() {
        return displayName;
    }

    public Optional<String> bio() {
        return bio;
    }

    public Optional<String> avatarUrl() {
        return avatarUrl;
    }

    public String themeId() {
        return themeId;
    }

    public Optional<UUID> customTemplateId() {
        return customTemplateId;
    }

    public boolean hideBranding() {
        return hideBranding;
    }

    public String status() {
        return status;
    }
}
