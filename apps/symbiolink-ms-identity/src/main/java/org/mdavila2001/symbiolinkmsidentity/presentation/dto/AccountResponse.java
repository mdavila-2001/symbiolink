package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountRegisteredResult;

public record AccountResponse(String accountId, String email, String role, String status) {

    public static AccountResponse from(AccountRegisteredResult result) {
        return new AccountResponse(
                result.accountId().toString(), result.email().value(), result.role().name(), result.status().name());
    }
}
