package org.mdavila2001.symbiolinkmsprofile.infrastructure.outbox;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "outbox.relay.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxRelayScheduler {

    private static final Logger LOGGER = LoggerFactory.getLogger(OutboxRelayScheduler.class);

    private final OutboxMessageJpaRepository repository;
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;
    private final Map<String, Boolean> returnedMessageIds = new ConcurrentHashMap<>();

    @Value("${rabbitmq.exchange:symbiolink.events.topic}")
    private String exchange = "symbiolink.events.topic";

    @Value("${outbox.relay.batch-size:50}")
    private int batchSize = 50;

    @Value("${outbox.relay.max-attempts:5}")
    private int maxAttempts = 5;

    @Value("${outbox.relay.confirm-timeout-ms:5000}")
    private long confirmTimeoutMs = 5000L;

    public OutboxRelayScheduler(
            OutboxMessageJpaRepository repository,
            RabbitTemplate rabbitTemplate,
            ObjectMapper objectMapper) {
        this.repository = Objects.requireNonNull(repository, "OutboxMessageJpaRepository must not be null");
        this.rabbitTemplate = Objects.requireNonNull(rabbitTemplate, "RabbitTemplate must not be null");
        this.objectMapper = Objects.requireNonNull(objectMapper, "ObjectMapper must not be null");
        this.rabbitTemplate.setReturnsCallback(unroutable -> {
            String messageId = unroutable.getMessage().getMessageProperties().getMessageId();
            if (messageId != null) {
                returnedMessageIds.put(messageId, Boolean.TRUE);
            }
        });
    }

    @Scheduled(fixedDelayString = "${symbiolink.outbox.poll-interval-ms:1000}")
    @Transactional
    public void processPendingOutbox() {
        List<OutboxMessageJpaEntity> pending = repository.lockPendingBatch(maxAttempts, batchSize);
        if (pending.isEmpty()) {
            return;
        }
        for (OutboxMessageJpaEntity entity : pending) {
            publishMessage(entity);
        }
    }

    private void publishMessage(OutboxMessageJpaEntity entity) {
        String messageId = entity.getId().toString();
        try {
            Message message = toAmqpMessage(entity, messageId);
            publishWithConfirm(entity.getEventType(), message, messageId);
            entity.setPublishedAt(Instant.now());
            repository.save(entity);
        } catch (Exception ex) {
            returnedMessageIds.remove(messageId);
            recordFailure(entity, ex);
        }
    }

    private void publishWithConfirm(String routingKey, Message message, String messageId) {
        rabbitTemplate.invoke(operations -> {
            operations.send(exchange, routingKey, message, new CorrelationData(messageId));
            operations.waitForConfirmsOrDie(confirmTimeoutMs);
            return Boolean.TRUE;
        });
        if (returnedMessageIds.remove(messageId) != null) {
            throw new IllegalStateException("No queue bound to routing key " + routingKey);
        }
    }

    private void recordFailure(OutboxMessageJpaEntity entity, Exception ex) {
        int nextAttempts = entity.getAttempts() + 1;
        entity.setAttempts(nextAttempts);
        repository.save(entity);
        if (nextAttempts >= maxAttempts) {
            LOGGER.error("Outbox event {} exhausted {} attempts: {}", entity.getId(), maxAttempts, ex.getMessage(), ex);
            return;
        }
        LOGGER.error("Failed to relay outbox event {}: {}", entity.getId(), ex.getMessage(), ex);
    }

    private Message toAmqpMessage(OutboxMessageJpaEntity entity, String messageId) throws Exception {
        byte[] body = buildEnvelopeBytes(entity);
        return MessageBuilder.withBody(body)
                .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                .setContentEncoding(StandardCharsets.UTF_8.name())
                .setMessageId(messageId)
                .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                .build();
    }

    private byte[] buildEnvelopeBytes(OutboxMessageJpaEntity entity) throws Exception {
        ObjectNode envelope = objectMapper.createObjectNode();
        envelope.put("eventId", entity.getId().toString());
        envelope.put("eventType", entity.getEventType());
        envelope.put("aggregateId", entity.getAggregateId());
        envelope.put("occurredAt", entity.getCreatedAt().toString());
        JsonNode payloadNode = objectMapper.readTree(entity.getPayload());
        envelope.set("payload", payloadNode);
        return objectMapper.writeValueAsBytes(envelope);
    }
}
