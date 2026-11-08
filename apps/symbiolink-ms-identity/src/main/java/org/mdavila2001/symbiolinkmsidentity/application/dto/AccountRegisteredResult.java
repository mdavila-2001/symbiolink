package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.Account;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Email;
import org.mdavila2001.symbiolinkmsidentity.domain.model.Role;

public record AccountRegisteredResult(AccountId accountId, Email email, Role role, AccountStatus status) {

    public static AccountRegisteredResult from(Account account) {
        return new AccountRegisteredResult(account.id(), account.email(), account.role(), account.status());
    }
}
