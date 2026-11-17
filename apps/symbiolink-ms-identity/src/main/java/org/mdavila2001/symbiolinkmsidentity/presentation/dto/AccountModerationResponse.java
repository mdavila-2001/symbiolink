package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import org.mdavila2001.symbiolinkmsidentity.application.dto.AccountModerationResult;

public record AccountModerationResponse(String accountId, String status) {

    public static AccountModerationResponse from(AccountModerationResult result) {
        return new AccountModerationResponse(result.accountId().toString(), result.status().name());
    }
}
