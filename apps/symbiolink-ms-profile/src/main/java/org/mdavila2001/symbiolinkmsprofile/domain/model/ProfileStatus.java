package org.mdavila2001.symbiolinkmsprofile.domain.model;

import java.util.function.Supplier;
import org.mdavila2001.symbiolinkmsprofile.domain.state.ActiveState;
import org.mdavila2001.symbiolinkmsprofile.domain.state.PendingState;
import org.mdavila2001.symbiolinkmsprofile.domain.state.ProfileState;
import org.mdavila2001.symbiolinkmsprofile.domain.state.SuspendedState;

public enum ProfileStatus {

    PENDING(PendingState::new),
    ACTIVE(ActiveState::new),
    SUSPENDED(SuspendedState::new);

    private final Supplier<ProfileState> stateFactory;

    ProfileStatus(Supplier<ProfileState> stateFactory) {
        this.stateFactory = stateFactory;
    }

    public ProfileState toState() {
        return stateFactory.get();
    }
}
