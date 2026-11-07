package org.mdavila2001.symbiolinkmsidentity.domain.state;

public final class ActiveAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        // an active account may authenticate: nothing to enforce
    }
}
