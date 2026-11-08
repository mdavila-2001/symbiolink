package org.mdavila2001.symbiolinkmsidentity.domain.model;

import java.util.function.Supplier;
import org.mdavila2001.symbiolinkmsidentity.domain.state.AccountState;
import org.mdavila2001.symbiolinkmsidentity.domain.state.ActiveAccountState;
import org.mdavila2001.symbiolinkmsidentity.domain.state.PendingVerificationAccountState;
import org.mdavila2001.symbiolinkmsidentity.domain.state.SuspendedAccountState;

/** Mirrors ck_accounts_status; each value knows the State object that governs it. */
public enum AccountStatus {
    ACTIVE(ActiveAccountState::new),
    SUSPENDED(SuspendedAccountState::new),
    PENDING_VERIFICATION(PendingVerificationAccountState::new);

    private final Supplier<AccountState> state;

    AccountStatus(Supplier<AccountState> state) {
        this.state = state;
    }

    public AccountState toState() {
        return state.get();
    }
}
