package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import org.mdavila2001.symbiolinkmsidentity.application.dto.RelaySettings;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(OutboxRelayProperties.class)
public class MessagingConfig {

    @Bean
    public RelaySettings relaySettings(OutboxRelayProperties properties) {
        return new RelaySettings(properties.batchSize());
    }
}
