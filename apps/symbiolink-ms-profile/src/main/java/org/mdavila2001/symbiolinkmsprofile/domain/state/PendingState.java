package org.mdavila2001.symbiolinkmsprofile.domain.state;

import java.util.Objects;
import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class PendingState implements ProfileState {

    private static final String CANNOT_REACTIVATE_PENDING_MESSAGE =
            "Cannot reactivate a PENDING profile.";

    @Override
    public ProfileState claimUsername(Username username) {
        Objects.requireNonNull(username, "Username must not be null");
        return new ActiveState();
    }

    @Override
    public ProfileState suspend() {
        return new SuspendedState();
    }

    @Override
    public ProfileState reactivate() {
        throw new InvalidStateTransitionException(CANNOT_REACTIVATE_PENDING_MESSAGE);
    }

    @Override
    public ProfileStatus status() {
        return ProfileStatus.PENDING;
    }
}
