package org.mdavila2001.symbiolinkmsidentity.infrastructure.messaging;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.mdavila2001.symbiolinkmsidentity.application.port.EventPublisher;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EventPublishFailedException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.infrastructure.config.OutboxRelayProperties;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Publishes with publisher confirms and mandatory routing: the call returns only if the broker accepted the
 * message and at least one queue received it. The topology belongs to infra/rabbitmq/definitions.json.
 */
@Component
public class RabbitEventPublisherAdapter implements EventPublisher {

    private final RabbitTemplate template;
    private final String exchange;
    private final OutboxRelayProperties properties;
    private final Map<String, Boolean> returned = new ConcurrentHashMap<>();

    public RabbitEventPublisherAdapter(
            RabbitTemplate template,
            @Value("${rabbitmq.exchange}") String exchange,
            OutboxRelayProperties properties) {
        this.template = template;
        this.exchange = exchange;
        this.properties = properties;
        template.setReturnsCallback(unroutable ->
                returned.put(unroutable.getMessage().getMessageProperties().getMessageId(), Boolean.TRUE));
    }

    @Override
    public void publish(OutboxMessage message) {
        String messageId = message.id().toString();
        Message amqp = toAmqp(message, messageId);
        try {
            template.invoke(operations -> {
                operations.send(exchange, message.eventType(), amqp, new CorrelationData(messageId));
                operations.waitForConfirmsOrDie(properties.confirmTimeout().toMillis());
                return Boolean.TRUE;
            });
        } catch (AmqpException brokerProblem) {
            returned.remove(messageId);
            throw new EventPublishFailedException(brokerProblem.getClass().getSimpleName());
        }
        if (returned.remove(messageId) != null) {
            throw new EventPublishFailedException("no queue is bound to " + message.eventType());
        }
    }

    private static Message toAmqp(OutboxMessage message, String messageId) {
        return MessageBuilder.withBody(message.payload().getBytes(StandardCharsets.UTF_8))
                .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                .setContentEncoding(StandardCharsets.UTF_8.name())
                .setMessageId(messageId)
                .setDeliveryMode(MessageDeliveryMode.PERSISTENT)
                .build();
    }
}
