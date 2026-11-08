package org.mdavila2001.symbiolinkmsidentity.application.dto;

public record AuthTokensResult(String accessToken, String refreshToken, long expiresInSeconds) {

    @Override
    public String toString() {
        return "AuthTokensResult[redacted]";
    }
}
