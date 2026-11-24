package org.mdavila2001.symbiolinkmsprofile.domain.state;

import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileStatus;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public interface ProfileState {

    ProfileState claimUsername(Username username);

    ProfileState suspend();

    ProfileState reactivate();

    ProfileStatus status();
}
