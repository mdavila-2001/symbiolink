package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import java.util.Objects;
import java.util.UUID;
import org.mdavila2001.symbiolinkmsprofile.application.dto.ProfileView;

public final class ProfileResponse {

    private final UUID id;
    private final String username;
    private final String displayName;
    private final String status;

    private ProfileResponse(ProfileView view) {
        this.id = view.id();
        this.username = view.username().orElse(null);
        this.displayName = view.displayName();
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

    public String getStatus() {
        return status;
    }
}
