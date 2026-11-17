package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;

/** The administrator the gateway says is calling and the account to suspend. */
public record SuspendAccountCommand(AccountId actor, AccountId target) {
}
