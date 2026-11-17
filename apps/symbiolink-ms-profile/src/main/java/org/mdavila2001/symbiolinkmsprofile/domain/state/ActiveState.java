package org.mdavila2001.symbiolinkmsprofile.domain.state;

import org.mdavila2001.symbiolinkmsprofile.domain.exception.InvalidStateTransitionException;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public final class ActiveState implements ProfileState {

    private static final String ALREADY_ACTIVE_MESSAGE =
            "Cannot claim initial username on an already ACTIVE profile.";
    private static final String ALREADY_ACTIVE_REACTIVATE_MESSAGE =
            "Cannot reactivate an already ACTIVE profile.";

    @Override
    public ProfileState claimUsername(Username username) {
        throw new InvalidStateTransitionException(ALREADY_ACTIVE_MESSAGE);
    }

    @Override
    public ProfileState suspend() {
        return new SuspendedState();
    }

    @Override
    public ProfileState reactivate() {
        throw new InvalidStateTransitionException(ALREADY_ACTIVE_REACTIVATE_MESSAGE);
    }

    @Override
    public ProfileStatus status() {
        return ProfileStatus.ACTIVE;
    }
}
