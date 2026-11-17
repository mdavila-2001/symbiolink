package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

public final class SuspendedAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        throw new AccountSuspendedException();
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
