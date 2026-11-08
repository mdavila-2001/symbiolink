package org.mdavila2001.symbiolinkmsprofile.presentation.messaging;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import org.awaitility.Awaitility;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.application.port.ProcessedEventRepository;
import org.mdavila2001.symbiolinkmsprofile.domain.model.AccountId;
import org.mdavila2001.symbiolinkmsprofile.domain.model.Entitlements;
import org.mdavila2001.symbiolinkmsprofile.domain.port.EntitlementsRepository;
import org.mdavila2001.symbiolinkmsprofile.support.IntegrationTestBase;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;

class UserRegisteredListenerTest extends IntegrationTestBase {

    private static final Duration FIVE_SECONDS = Duration.ofSeconds(5);
    private static final long DLQ_TIMEOUT_MS = 5000L;

    @Autowired
    private RabbitTemplate rabbitTemplate;

    @Autowired
    private EntitlementsRepository entitlementsRepository;

    @Autowired
    private ProcessedEventRepository processedEventRepository;

    @Test
    void consumesUserRegisteredEventAndCreatesBasicEntitlementsIdempotently() {
        UUID eventId = UUID.randomUUID();
        UUID accountId = UUID.randomUUID();
        Message message = buildJsonMessage("""
                {
                  "eventId": "%s",
                  "eventType": "identity.user.registered",
                  "aggregateId": "%s",
                  "occurredAt": "2026-10-16T04:15:00Z",
                  "payload": {
                    "accountId": "%s",
                    "email": "developer@symbiolink.io",
                    "role": "ROLE_USER"
                  }
                }
                """.formatted(eventId, accountId, accountId));

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_REGISTERED_ROUTING_KEY, message);
        rabbitTemplate.send(TOPIC_EXCHANGE, USER_REGISTERED_ROUTING_KEY, message);

        AccountId domainAccountId = new AccountId(accountId);
        Awaitility.await()
                .atMost(FIVE_SECONDS)
                .untilAsserted(() -> {
                    assertThat(processedEventRepository.existsByEventId(eventId)).isTrue();
                    assertThat(entitlementsRepository.findForUpdate(domainAccountId))
                            .contains(Entitlements.basicFor(domainAccountId));
                });
    }

    @Test
    void routesMessageMissingAccountIdToDeadLetterQueueWithoutCreatingEntitlements() {
        drainDeadLetterQueue();
        Message invalidMessage = buildJsonMessage("{\"foo\":1}");

        rabbitTemplate.send(TOPIC_EXCHANGE, USER_REGISTERED_ROUTING_KEY, invalidMessage);

        Message deadLettered = rabbitTemplate.receive(DEAD_LETTER_QUEUE, DLQ_TIMEOUT_MS);
        assertThat(deadLettered).isNotNull();
    }

    private Message buildJsonMessage(String json) {
        MessageProperties properties = new MessageProperties();
        properties.setContentType(MessageProperties.CONTENT_TYPE_JSON);
        return new Message(json.getBytes(StandardCharsets.UTF_8), properties);
    }

    private void drainDeadLetterQueue() {
        while (rabbitTemplate.receive(DEAD_LETTER_QUEUE, 50L) != null) {
            // Drain residual messages from previous tests
        }
    }
}
