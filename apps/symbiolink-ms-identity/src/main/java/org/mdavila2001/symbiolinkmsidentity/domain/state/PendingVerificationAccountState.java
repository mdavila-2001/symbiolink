package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountPendingVerificationException;

public final class PendingVerificationAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        throw new AccountPendingVerificationException();
    }
}
