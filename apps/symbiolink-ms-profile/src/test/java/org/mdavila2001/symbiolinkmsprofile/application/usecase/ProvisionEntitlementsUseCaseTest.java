package org.mdavila2001.symbiolinkmsprofile.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.dto.UserRegisteredEvent;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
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

    @Test
    void provisionsBasicEntitlementsOnceWhenSameEventDeliveredTwice() {
        ProcessedEventRepository processedEvents = mock(ProcessedEventRepository.class);
        EntitlementsRepository entitlements = mock(EntitlementsRepository.class);
        ProvisionEntitlementsUseCase useCase =
                new ProvisionEntitlementsUseCase(processedEvents, entitlements);

        UUID eventId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        UserRegisteredEvent event = new UserRegisteredEvent(
                eventId,
                "identity.user.registered",
                new UserRegisteredEvent.Payload(accountId));

        when(processedEvents.existsByEventId(eventId)).thenReturn(false, true);

        useCase.execute(event);
        useCase.execute(event);

        verify(processedEvents, times(1)).markProcessed(eventId, "identity.user.registered");
        verify(entitlements, times(1))
                .createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));
    }

    @Test
    void skipsProvisioningWhenEventAlreadyInInbox() {
        ProcessedEventRepository processedEvents = mock(ProcessedEventRepository.class);
        EntitlementsRepository entitlements = mock(EntitlementsRepository.class);
        ProvisionEntitlementsUseCase useCase =
                new ProvisionEntitlementsUseCase(processedEvents, entitlements);

        UUID eventId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        UserRegisteredEvent event = new UserRegisteredEvent(
                eventId,
                "identity.user.registered",
                new UserRegisteredEvent.Payload(accountId));
        when(processedEvents.existsByEventId(eventId)).thenReturn(true);

        useCase.execute(event);

        verify(processedEvents, never()).markProcessed(eventId, "identity.user.registered");
        verify(entitlements, never())
                .createIfAbsent(Entitlements.basicFor(new AccountId(accountId)));
    }
}
