package org.mdavila2001.symbiolinkmsidentity.application.dto;

import org.mdavila2001.symbiolinkmsidentity.domain.model.ClientContext;

public record RefreshSessionCommand(String refreshToken, ClientContext client) {

    @Override
    public String toString() {
        return "RefreshSessionCommand[redacted]";
    }
}
