package org.mdavila2001.symbiolinkmsprofile.domain.state;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class PendingState implements ProfileState {

    @Override
    public ProfileState claimUsername(Username username) {
        Objects.requireNonNull(username, "Username must not be null");
        return new ActiveState();
    }

    @Override
    public ProfileStatus status() {
        return ProfileStatus.PENDING;
    }
}
