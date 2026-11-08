package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountSuspendedException;

public final class SuspendedAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        throw new AccountSuspendedException();
    }
}
