package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.config.AmqpConfig;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.support.converter.SmartMessageConverter;
import org.springframework.core.ParameterizedTypeReference;

class ProvisionEntitlementsUseCaseTest {

    private static final String CATALOG_EVENT_JSON = """
            {
              "eventId": "a7b3c4d5-e6f7-48a9-bc01-123456789abc",
              "eventType": "identity.user.registered",
              "aggregateId": "550e8400-e29b-41d4-a716-446655440000",
              "occurredAt": "2026-10-16T04:15:00Z",
              "payload": {
                "accountId": "550e8400-e29b-41d4-a716-446655440000",
                "email": "developer@symbiolink.io",
                "role": "ROLE_USER"
              }
            }
            """;

    @Test
    void deserializesCatalogUserRegisteredIntegrationEventIgnoringUnknownFields() {
        SmartMessageConverter converter =
                (SmartMessageConverter) new AmqpConfig().amqpMessageConverter();
        MessageProperties properties = new MessageProperties();
        properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        Message message = new Message(
                CATALOG_EVENT_JSON.getBytes(StandardCharsets.UTF_8), properties);

        UserRegisteredEvent event = (UserRegisteredEvent) converter.fromMessage(
                message, new ParameterizedTypeReference<UserRegisteredEvent>() {});

        assertThat(event.eventId())
                .isEqualTo(UUID.fromString("a7b3c4d5-e6f7-48a9-bc01-123456789abc"));
        assertThat(event.eventType()).isEqualTo("identity.user.registered");
        assertThat(event.accountId())
                .contains(UUID.fromString("550e8400-e29b-41d4-a716-446655440000"));
        assertThat(event.hasRequiredIdentifiers()).isTrue();
    }
}
