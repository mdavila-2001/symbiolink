package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import java.time.Clock;
import org.mdavila2001.symbiolinkmsidentity.application.dto.TokenLifetimes;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.security.PemKeyLoader;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.security.RsaJwtAdapter;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Loads the RSA pair at start-up: a missing or unreadable key stops the service instead of failing at login. */
@Configuration
@EnableConfigurationProperties(JwtProperties.class)
public class SecurityBeansConfig {

    @Bean
    public TokenLifetimes tokenLifetimes(JwtProperties properties) {
        return new TokenLifetimes(properties.accessTokenTimeToLive(), properties.refreshTokenTimeToLive());
    }

    @Bean
    public RsaJwtAdapter rsaJwtAdapter(JwtProperties properties, Clock clock) {
        return new RsaJwtAdapter(
                PemKeyLoader.loadPrivateKey(properties.privateKeyPath()),
                PemKeyLoader.loadPublicKey(properties.publicKeyPath()),
                properties.accessTokenTimeToLive(),
                clock);
    }
}
