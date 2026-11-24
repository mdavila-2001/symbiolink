package org.mdavila2001.symbiolinkmsprofile.infrastructure.outbox;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaEntity;
import org.mdavila2001.symbiolinkmsprofile.infrastructure.persistence.OutboxMessageJpaRepository;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.ReturnedMessage;
import org.springframework.amqp.rabbit.connection.CorrelationData;
import org.springframework.amqp.rabbit.core.RabbitOperations;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.rabbit.core.RabbitTemplate.ReturnsCallback;

class OutboxRelaySchedulerTest {

    private OutboxMessageJpaRepository repository;
    private RabbitTemplate rabbitTemplate;
    private RabbitOperations operations;
    private ReturnsCallback registeredReturnsCallback;
    private OutboxRelayScheduler scheduler;

    @BeforeEach
    void setUp() {
        repository = mock(OutboxMessageJpaRepository.class);
        rabbitTemplate = mock(RabbitTemplate.class);
        operations = mock(RabbitOperations.class);

        doAnswer(invocation -> {
            registeredReturnsCallback = invocation.getArgument(0);
            return null;
        }).when(rabbitTemplate).setReturnsCallback(any());

        when(rabbitTemplate.invoke(any())).thenAnswer(invocation -> {
            RabbitTemplate.OperationsCallback<?> callback = invocation.getArgument(0);
            return callback.doInRabbit(operations);
        });

        scheduler = new OutboxRelayScheduler(repository, rabbitTemplate, new ObjectMapper());
    }

    private OutboxMessageJpaEntity pendingEntity(int attempts) {
        OutboxMessageJpaEntity entity = new OutboxMessageJpaEntity();
        entity.setId(UUID.randomUUID());
        entity.setAggregateType("PROFILE");
        entity.setAggregateId(UUID.randomUUID().toString());
        entity.setEventType("profile.created");
        entity.setPayload("{\"profileId\":\"123\"}");
        entity.setAttempts(attempts);
        entity.setCreatedAt(Instant.now());
        return entity;
    }

    @Test
    void exposesSingleInjectedConstructorWithoutObjectMapperFallback() {
        assertThat(OutboxRelayScheduler.class.getDeclaredConstructors()).hasSize(1);
    }

    @Test
    void publishesPendingBatchWithConfirmationsAndMarksPublishedAt() {
        OutboxMessageJpaEntity entity = pendingEntity(0);
        when(repository.lockPendingBatch(anyInt(), anyInt())).thenReturn(List.of(entity));

        scheduler.processPendingOutbox();

        verify(repository).lockPendingBatch(5, 50);
        verify(rabbitTemplate).invoke(any());
        verify(operations).send(
                eq("symbiolink.events.topic"),
                eq("profile.created"),
                any(Message.class),
                any(CorrelationData.class));
        verify(operations).waitForConfirmsOrDie(anyLong());
        assertThat(entity.getPublishedAt()).isNotNull();
        assertThat(entity.getAttempts()).isZero();
        verify(repository).save(entity);
    }

    @Test
    void doesNotMarkPublishedWhenBrokerFailsConfirmationAndIncrementsAttempts() {
        OutboxMessageJpaEntity entity = pendingEntity(0);
        when(repository.lockPendingBatch(anyInt(), anyInt())).thenReturn(List.of(entity));
        doAnswer(inv -> {
            throw new AmqpException("broker nack");
        }).when(operations).waitForConfirmsOrDie(anyLong());

        scheduler.processPendingOutbox();

        assertThat(entity.getPublishedAt()).isNull();
        assertThat(entity.getAttempts()).isEqualTo(1);
        verify(repository).save(entity);
    }

    @Test
    void doesNotMarkPublishedWhenMessageIsReturnedAsUnroutable() {
        OutboxMessageJpaEntity entity = pendingEntity(4);
        when(repository.lockPendingBatch(anyInt(), anyInt())).thenReturn(List.of(entity));
        doAnswer(inv -> {
            Message returned = inv.getArgument(2, Message.class);
            if (registeredReturnsCallback != null) {
                registeredReturnsCallback.returnedMessage(
                        new ReturnedMessage(returned, 312, "NO_ROUTE", "symbiolink.events.topic", "profile.created"));
            }
            return null;
        }).when(operations).send(any(), any(), any(Message.class), any(CorrelationData.class));

        scheduler.processPendingOutbox();

        assertThat(entity.getPublishedAt()).isNull();
        assertThat(entity.getAttempts()).isEqualTo(5);
        verify(repository).save(entity);
    }

    @Test
    void ignoresReturnedMessageWhenMessageIdIsNull() {
        Message messageWithoutId = new Message(new byte[0]);
        ReturnedMessage returned = new ReturnedMessage(
                messageWithoutId, 312, "NO_ROUTE", "symbiolink.events.topic", "profile.created");

        registeredReturnsCallback.returnedMessage(returned);

        verify(repository, never()).save(any());
    }

    @Test
    void skipsPublishingWhenLockedBatchIsEmpty() {
        when(repository.lockPendingBatch(anyInt(), anyInt())).thenReturn(List.of());

        scheduler.processPendingOutbox();

        verify(rabbitTemplate, never()).invoke(any());
    }
}
