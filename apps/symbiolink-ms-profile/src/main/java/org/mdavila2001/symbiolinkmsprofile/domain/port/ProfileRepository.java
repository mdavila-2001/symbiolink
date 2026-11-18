package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Profile;
import org.mdavila2001.symbiolinkmsprofile.domain.model.ProfileId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Username;

public interface ProfileRepository {

    Profile save(Profile profile);

    Optional<Profile> findById(ProfileId id);

    Optional<Profile> findByIdAndAccountId(ProfileId id, AccountId accountId);

    Optional<Profile> findByIdAndAccountIdForUpdate(ProfileId id, AccountId accountId);

    Optional<Profile> findByUsername(Username username);

    java.util.List<Profile> findByAccountId(AccountId accountId);

    long countByAccountId(AccountId accountId);

    boolean existsByUsername(Username username);

    int reassignActiveTheme(String deactivatedTemplateId, String fallbackThemeId);

    int reassignInactiveTheme(String deactivatedTemplateId, String fallbackThemeId);
}
