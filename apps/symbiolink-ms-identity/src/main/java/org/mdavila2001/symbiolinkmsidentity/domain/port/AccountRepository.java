package org.mdavila2001.symbiolinkmsidentity.domain.port;

import java.util.Optional;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountPage;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountSearchFilter;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;

public interface AccountRepository {

    boolean existsByEmail(Email email);

    Optional<Account> findById(AccountId id);

    /** @throws org.mdavila2001.symbiolinkmsidentity.domain.exception.EmailAlreadyExistsException on a unique-email race */
    Account save(Account account);

    /** Locks the row so concurrent failed logins cannot lose increments. */
    Optional<Account> findByEmailForUpdate(Email email);

    /** Locks the row so concurrent moderation of one account is serialised; call it inside a transaction. */
    Optional<Account> findByIdForUpdate(AccountId id);

    /** Returns a deterministic page ordered by creation timestamp descending, then id ascending. */
    default AccountPage findPage(int page, int size) {
        return findPage(page, size, AccountSearchFilter.none());
    }

    /** Returns a filtered deterministic page ordered by creation timestamp descending, then id ascending. */
    AccountPage findPage(int page, int size, AccountSearchFilter filter);
}
