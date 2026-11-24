package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.time.Instant;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshSession;
import org.mdavila2001.symbiolinkmsidentity.domain.model.RefreshTokenHash;

public interface RefreshSessionRepository {

    RefreshSession save(RefreshSession session);

    /** Locks the row so a refresh token can be redeemed exactly once. */
    Optional<RefreshSession> findByTokenHashForUpdate(RefreshTokenHash tokenHash);

    /** Revokes every still-active session of the account; returns how many were revoked. */
    int revokeAllActive(AccountId accountId, Instant now);
}
