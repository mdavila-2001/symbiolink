package org.mdavila2001.symbiolinkmspayment.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mdavila2001.symbiolinkmspayment.application.port.EventPublisher;
import org.mdavila2001.symbiolinkmspayment.domain.exception.EventPublishFailedException;
import org.mdavila2001.symbiolinkmspayment.domain.model.OutboxMessage;
import org.mdavila2001.symbiolinkmspayment.domain.port.OutboxRepository;

class PublishOutboxMessagesUseCaseTest {

    private static final Instant NOW = Instant.parse("2026-11-11T12:00:00Z");
    private static final Clock CLOCK = Clock.fixed(NOW, ZoneOffset.UTC);

    private final FakeOutbox outbox = new FakeOutbox();
    private final List<String> sent = new ArrayList<>();

    private static OutboxMessage message(String eventType) {
        return OutboxMessage.create("Payment", UUID.randomUUID().toString(), eventType, "{}");
    }

    private PublishOutboxMessagesUseCase relay(EventPublisher publisher) {
        return new PublishOutboxMessagesUseCase(outbox, publisher, 10, CLOCK);
    }

    @Test
    @DisplayName("Should publish pending messages in order and mark each as published")
    void shouldPublishAndMark() {
        OutboxMessage first = message("payment.succeeded");
        OutboxMessage second = message("payment.failed");
        outbox.rows.add(first);
        outbox.rows.add(second);

        int published = relay(m -> sent.add(m.eventType())).publishPendingBatch();

        assertThat(published).isEqualTo(2);
        assertThat(sent).containsExactly("payment.succeeded", "payment.failed");
        assertThat(outbox.published).containsExactly(first.id(), second.id());
    }

    @Test
    @DisplayName("Should stop the batch at the first failure, count the attempt and leave the rest untouched")
    void shouldStopAtFirstFailure() {
        OutboxMessage first = message("payment.succeeded");
        OutboxMessage second = message("payment.failed");
        outbox.rows.add(first);
        outbox.rows.add(second);

        int published = relay(m -> {
            throw new EventPublishFailedException("no queue is bound");
        }).publishPendingBatch();

        assertThat(published).isZero();
        assertThat(outbox.published).isEmpty();
        assertThat(outbox.failed).containsExactly(first.id());
    }

    @Test
    @DisplayName("Should publish nothing when the outbox is empty")
    void shouldDoNothingWhenEmpty() {
        assertThat(relay(m -> sent.add(m.eventType())).publishPendingBatch()).isZero();
        assertThat(sent).isEmpty();
    }

    @Test
    @DisplayName("Should reject a non-positive batch size")
    void shouldRejectInvalidBatchSize() {
        assertThatThrownBy(() -> new PublishOutboxMessagesUseCase(outbox, m -> { }, 0, CLOCK))
                .isInstanceOf(IllegalArgumentException.class);
    }

    private static final class FakeOutbox implements OutboxRepository {
        private final List<OutboxMessage> rows = new ArrayList<>();
        private final List<UUID> published = new ArrayList<>();
        private final List<UUID> failed = new ArrayList<>();

        @Override
        public void save(OutboxMessage message) { rows.add(message); }

        @Override
        public List<OutboxMessage> lockPendingBatch(int limit) { return rows.stream().limit(limit).toList(); }

        @Override
        public void markPublished(UUID id, Instant publishedAt) { published.add(id); }

        @Override
        public void recordFailedAttempt(UUID id) { failed.add(id); }
    }
}
