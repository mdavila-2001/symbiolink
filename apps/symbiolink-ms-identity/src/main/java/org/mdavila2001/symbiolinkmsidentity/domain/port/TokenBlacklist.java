package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.time.Duration;

public interface TokenBlacklist {

    /**
     * Makes the gateway reject the token id for the rest of its life.
     *
     * @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.TokenBlacklistUnavailableException on store failure
     */
    void revoke(String jti, Duration remainingLifetime);
}
