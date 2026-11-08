package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;

public record LoginCommand(String email, String password, ClientContext client) {

    @Override
    public String toString() {
        return "LoginCommand[email=" + email + "]";
    }
}
