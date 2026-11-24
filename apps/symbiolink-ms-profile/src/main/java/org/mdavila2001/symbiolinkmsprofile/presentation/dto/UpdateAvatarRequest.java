package org.mdavila2001.symbiolinkmsprofile.presentation.dto;

import jakarta.validation.constraints.Size;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AvatarUrl;

public record UpdateAvatarRequest(Optional<@Size(max = AvatarUrl.MAX_LENGTH) String> avatarUrl) {

    public UpdateAvatarRequest {
        avatarUrl = avatarUrl == null ? Optional.empty() : avatarUrl;
    }
}
