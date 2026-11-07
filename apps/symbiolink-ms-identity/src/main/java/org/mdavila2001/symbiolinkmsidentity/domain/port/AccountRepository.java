package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;

public interface AccountRepository {

    boolean existsByEmail(Email email);

    Optional<Account> findById(AccountId id);

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException on a unique-email race */
    Account save(Account account);

    /** Locks the row so concurrent failed logins cannot lose increments. */
    Optional<Account> findByEmailForUpdate(Email email);
}
