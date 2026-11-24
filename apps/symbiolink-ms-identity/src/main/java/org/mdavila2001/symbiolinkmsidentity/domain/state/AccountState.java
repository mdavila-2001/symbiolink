package org.mdavila2001.symbiolinkmsidentity.domain.state;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

/** State pattern: what an account in a given lifecycle status may do. */
public interface AccountState {

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.IdentityDomainException when it may not */
    void ensureCanAuthenticate();

    /**
     * Idempotent: suspending a suspended account yields the same status.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException when not allowed
     */
    AccountStatus statusAfterSuspension();

    /**
     * Idempotent: reactivating an active account yields the same status.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.InvalidAccountTransitionException when not allowed
     */
    AccountStatus statusAfterReactivation();
}
