package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.AccountId;

/** The bearer token being revoked and the account the gateway says is calling. */
public record LogoutCommand(String accessToken, AccountId caller) {

    @Override
    public String toString() {
        return "LogoutCommand[caller=" + caller + "]";
    }
}
