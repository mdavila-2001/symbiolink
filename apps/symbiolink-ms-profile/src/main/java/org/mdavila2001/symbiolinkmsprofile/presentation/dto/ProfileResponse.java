package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;

public final class ProfileResponse {

    private final UUID id;
    private final String username;
    private final String displayName;
    private final String bio;
    private final String avatarUrl;
    private final String themeId;
    private final UUID customTemplateId;
    private final boolean hideBranding;
    private final String status;

    private ProfileResponse(ProfileView view) {
        this.id = view.id();
        this.username = view.username().orElse(null);
        this.displayName = view.displayName();
        this.bio = view.bio().orElse(null);
        this.avatarUrl = view.avatarUrl().orElse(null);
        this.themeId = view.themeId();
        this.customTemplateId = view.customTemplateId().orElse(null);
        this.hideBranding = view.hideBranding();
        this.status = view.status();
    }

    public static ProfileResponse from(ProfileView view) {
        Objects.requireNonNull(view, "ProfileView must not be null");
        return new ProfileResponse(view);
    }

    public UUID getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getBio() {
        return bio;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public String getThemeId() {
        return themeId;
    }

    public UUID getCustomTemplateId() {
        return customTemplateId;
    }

    public boolean isHideBranding() {
        return hideBranding;
    }

    public String getStatus() {
        return status;
    }
}
