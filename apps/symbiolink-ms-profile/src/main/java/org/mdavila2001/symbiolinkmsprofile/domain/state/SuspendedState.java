package org.mdavila2001.symbiolinkmsprofile.domain.state;

import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class SuspendedState implements ProfileState {

    private static final String SUSPENDED_MESSAGE =
            "Cannot claim username on a SUSPENDED profile.";

    @Override
    public ProfileState claimUsername(Username username) {
        throw new InvalidStateTransitionException(SUSPENDED_MESSAGE);
    }

    @Override
    public ProfileState suspend() {
        return this;
    }

    @Override
    public ProfileState reactivate() {
        return new ActiveState();
    }

    @Override
    public ProfileStatus status() {
        return ProfileStatus.SUSPENDED;
    }
}
