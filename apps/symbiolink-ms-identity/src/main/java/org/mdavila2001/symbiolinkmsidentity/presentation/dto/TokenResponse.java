package org.mdavila2001.symbiolinkmsidentity.presentation.dto;

import org.mdavila2001.symbiolinkmsidentity.application.dto.AuthTokensResult;

public record TokenResponse(String accessToken, String refreshToken, String tokenType, long expiresIn) {

    private static final String BEARER = "Bearer";

    public static TokenResponse from(AuthTokensResult result) {
        return new TokenResponse(
                result.accessToken(), result.refreshToken(), BEARER, result.expiresInSeconds());
    }

    @Override
    public String toString() {
        return "TokenResponse[redacted]";
    }
}
