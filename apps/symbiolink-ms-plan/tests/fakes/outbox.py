from collections.abc import Sequence
from dataclasses import replace

from plans.domain.exceptions import EventPublishFailedException
from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.ports.event_publisher import EventPublisher
from plans.domain.ports.outbox_repository import OutboxRepository

NEVER_FAIL = 1_000_000


class InMemoryOutboxRepository(OutboxRepository):
    def __init__(self) -> None:
        self.messages: list[OutboxMessage] = []
        self.published: set[OutboxMessageId] = set()

    def append(self, message: OutboxMessage) -> None:
        self.messages.append(message)

    def count_for_aggregate(self, aggregate_id: str) -> int:
        return sum(1 for message in self.messages if message.aggregate_id == aggregate_id)

    def fetch_pending(self, limit: int) -> Sequence[OutboxMessage]:
        pending = [m for m in self.messages if m.id not in self.published]
        return pending[:limit]

    def mark_published(self, message_id: OutboxMessageId) -> None:
        self.published.add(message_id)

    def record_failure(self, message_id: OutboxMessageId) -> None:
        self.messages = [
            replace(m, attempts=m.attempts + 1) if m.id == message_id else m
            for m in self.messages
        ]

    def attempts_of(self, message_id: OutboxMessageId) -> int:
        return next(m.attempts for m in self.messages if m.id == message_id)


class RecordingEventPublisher(EventPublisher):
    """Accepts the first `accept` messages, then fails like an unreachable broker."""

    def __init__(self, accept: int = NEVER_FAIL) -> None:
        self.sent: list[OutboxMessage] = []
        self._accept = accept

    def publish(self, message: OutboxMessage) -> None:
        if len(self.sent) >= self._accept:
            raise EventPublishFailedException("broker unreachable")
        self.sent.append(message)
