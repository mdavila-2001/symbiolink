package org.mdavila2001.symbiolinkmsprofile.domain.port;

import java.util.List;
import java.util.Optional;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplate;
import org.mdavila2001.symbiolinkmsprofile.domain.model.CustomTemplateId;

public interface CustomTemplateRepository {

    CustomTemplate save(CustomTemplate template);

    Optional<CustomTemplate> findByIdAndAccountId(CustomTemplateId id, AccountId accountId);

    List<CustomTemplate> findByAccountIdOrderByUpdatedDesc(AccountId accountId);

    List<CustomTemplate> findActiveByAccountIdOrderByUpdatedDesc(AccountId accountId);

    long countActiveByAccountId(AccountId accountId);

    void deleteByIdAndAccountId(CustomTemplateId id, AccountId accountId);
}
