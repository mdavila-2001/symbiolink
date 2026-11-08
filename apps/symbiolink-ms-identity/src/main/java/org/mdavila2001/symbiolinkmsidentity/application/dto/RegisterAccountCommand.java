package org.mdavila2001.symbiolinkmsidentity.application.dto;

public record RegisterAccountCommand(String email, String password) {

    @Override
    public String toString() {
        return "RegisterAccountCommand[email=" + email + "]";
    }
}
