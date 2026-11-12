package org.mdavila2001.symbiolinkmsprofile.infrastructure.outbox;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Instant;
import java.util.List;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class OutboxRelayScheduler {

    private static final Logger LOGGER = LoggerFactory.getLogger(OutboxRelayScheduler.class);

    private final OutboxMessageJpaRepository repository;
    private final RabbitTemplate rabbitTemplate;
    private final ObjectMapper objectMapper;

    @Value("${rabbitmq.exchange:symbiolink.events.topic}")
    private String exchange;

    public OutboxRelayScheduler(
            OutboxMessageJpaRepository repository,
            RabbitTemplate rabbitTemplate) {
        this(repository, rabbitTemplate, new ObjectMapper());
    }

    @Autowired
    public OutboxRelayScheduler(
            OutboxMessageJpaRepository repository,
            RabbitTemplate rabbitTemplate,
            ObjectMapper objectMapper) {
        this.repository = repository;
        this.rabbitTemplate = rabbitTemplate;
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @Scheduled(fixedDelayString = "${symbiolink.outbox.poll-interval-ms:1000}")
    @Transactional
    public void processPendingOutbox() {
        List<OutboxMessageJpaEntity> pending = repository.findByPublishedAtIsNullOrderByCreatedAtAsc();
        if (pending.isEmpty()) {
            return;
        }
        for (OutboxMessageJpaEntity entity : pending) {
            publishMessage(entity);
        }
    }

    private void publishMessage(OutboxMessageJpaEntity entity) {
        try {
            byte[] body = buildEnvelopeBytes(entity);
            Message message = MessageBuilder.withBody(body)
                    .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                    .build();
            rabbitTemplate.send(exchange, entity.getEventType(), message);
            entity.setPublishedAt(Instant.now());
            repository.save(entity);
        } catch (Exception ex) {
            entity.setAttempts(entity.getAttempts() + 1);
            repository.save(entity);
            LOGGER.error("Failed to relay outbox event {}: {}", entity.getId(), ex.getMessage(), ex);
        }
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
