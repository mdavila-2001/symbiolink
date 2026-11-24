package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

public final class ActiveAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        // an active account may authenticate: nothing to enforce
    }

    @Override
    public AccountStatus statusAfterSuspension() {
        return AccountStatus.SUSPENDED;
    }

    @Override
    public AccountStatus statusAfterReactivation() {
        return AccountStatus.ACTIVE;
    }
}
