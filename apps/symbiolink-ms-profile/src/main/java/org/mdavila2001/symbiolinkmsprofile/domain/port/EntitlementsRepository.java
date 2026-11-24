package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;

public interface EntitlementsRepository {

    Optional<Entitlements> findForUpdate(AccountId accountId);

    void save(Entitlements entitlements);

    void createIfAbsent(Entitlements entitlements);
}
