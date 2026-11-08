package org.mdavila2001.symbiolinkmsidentity.infrastructure.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "outbox.relay")
public record OutboxRelayProperties(boolean enabled, Duration fixedDelay, int batchSize, Duration confirmTimeout) {
}
