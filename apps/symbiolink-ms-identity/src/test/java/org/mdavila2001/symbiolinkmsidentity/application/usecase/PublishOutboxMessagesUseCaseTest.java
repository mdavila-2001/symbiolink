package org.mdavila2001.symbiolinkmsidentity.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmsidentity.application.dto.RelaySettings;
import org.mdavila2001.symbiolinkmsidentity.application.port.EventPublisher;
import org.mdavila2001.symbiolinkmsidentity.domain.exception.EventPublishFailedException;
import org.mdavila2001.symbiolinkmsidentity.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmsidentity.domain.port.OutboxRepository;

class PublishOutboxMessagesUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");

    private final OutboxRepository outbox = mock(OutboxRepository.class);
    private final EventPublisher publisher = mock(EventPublisher.class);
    private final PublishOutboxMessagesUseCase useCase = new PublishOutboxMessagesUseCase(
            outbox, publisher, new RelaySettings(50), Clock.fixed(NOW, ZoneOffset.UTC));

    private static OutboxMessage message() {
        return new OutboxMessage(UUID.randomUUID(), "identity.user.registered", "{}", 0);
    }

    @Test
    void publishesInOrderAndMarksEachMessageAfterItIsConfirmed() {
        OutboxMessage first = message();
        OutboxMessage second = message();
        when(outbox.lockPendingBatch(50)).thenReturn(List.of(first, second));

        assertThat(useCase.publishPendingBatch()).isEqualTo(2);

        var order = inOrder(publisher, outbox);
        order.verify(publisher).publish(first);
        order.verify(outbox).markPublished(first.id(), NOW);
        order.verify(publisher).publish(second);
        order.verify(outbox).markPublished(second.id(), NOW);
    }

    @Test
    void anEmptyOutboxPublishesNothing() {
        when(outbox.lockPendingBatch(50)).thenReturn(List.of());

        assertThat(useCase.publishPendingBatch()).isZero();

        verify(publisher, never()).publish(any());
    }

    @Test
    void aFailureCountsAnAttemptAndStopsTheBatchLeavingTheRestPending() {
        OutboxMessage first = message();
        OutboxMessage broken = message();
        OutboxMessage third = message();
        when(outbox.lockPendingBatch(50)).thenReturn(List.of(first, broken, third));
        doThrow(new EventPublishFailedException("nack")).when(publisher).publish(broken);

        assertThat(useCase.publishPendingBatch()).isEqualTo(1);

        verify(outbox).markPublished(first.id(), NOW);
        verify(outbox).recordFailedAttempt(broken.id());
        verify(outbox, never()).markPublished(broken.id(), NOW);
        verify(publisher, never()).publish(third);
        verify(outbox, never()).recordFailedAttempt(third.id());
    }
}
