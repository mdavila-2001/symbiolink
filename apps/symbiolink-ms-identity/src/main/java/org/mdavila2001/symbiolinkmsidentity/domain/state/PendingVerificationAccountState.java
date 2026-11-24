package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.exception.AccountPendingVerificationException;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

/**
 * Moderation never applies here: reactivating would skip the verification the account still owes.
 */
public final class PendingVerificationAccountState implements AccountState {

    @Override
    public void ensureCanAuthenticate() {
        throw new AccountPendingVerificationException();
    }

    @Override
    public AccountStatus statusAfterSuspension() {
        throw new InvalidAccountTransitionException();
    }

    @Override
    public AccountStatus statusAfterReactivation() {
        throw new InvalidAccountTransitionException();
    }
}
