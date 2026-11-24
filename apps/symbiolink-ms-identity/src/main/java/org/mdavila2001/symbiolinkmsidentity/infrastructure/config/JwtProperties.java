package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** jwt.* properties; the token lifetimes are plain seconds, as in the environment templates. */
@ConfigurationProperties(prefix = "jwt")
public record JwtProperties(
        Path privateKeyPath,
        Path publicKeyPath,
        long accessTokenExpirationSeconds,
        long refreshTokenExpirationSeconds) {

    public Duration accessTokenTimeToLive() {
        return Duration.ofSeconds(accessTokenExpirationSeconds);
    }

    public Duration refreshTokenTimeToLive() {
        return Duration.ofSeconds(refreshTokenExpirationSeconds);
    }
}
