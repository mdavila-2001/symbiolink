package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountStatus;

/** The status the account is in after a moderation action. */
public record AccountModerationResult(AccountId accountId, AccountStatus status) {
}
