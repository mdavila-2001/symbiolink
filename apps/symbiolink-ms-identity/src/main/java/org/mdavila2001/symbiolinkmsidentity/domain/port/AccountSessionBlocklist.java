package org.mdavila2001.symbiolinkmsidentity.domain.port;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;

/** Per-account access-token block read by the gateway (ADR-017: jwt:account:blocked:&lt;accountId&gt;). */
public interface AccountSessionBlocklist {

    /**
     * Makes the gateway reject every access token of the account for the maximum token lifetime.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException on store failure
     */
    void block(AccountId accountId);

    /**
     * Lets the gateway accept the tokens of the account again. Deleting an absent key is a no-op.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException on store failure
     */
    void unblock(AccountId accountId);
}
