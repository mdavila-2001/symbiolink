from abc import ABC, abstractmethod
from collections.abc import Sequence

from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage


class OutboxRepository(ABC):
    @abstractmethod
    def append(self, message: OutboxMessage) -> None: ...

    @abstractmethod
    def count_for_aggregate(self, aggregate_id: str) -> int:
        """How many events were already recorded for this aggregate (event versioning)."""

    @abstractmethod
    def fetch_pending(self, limit: int) -> Sequence[OutboxMessage]:
        """Oldest unpublished messages, locked so concurrent relays do not take them too."""

    @abstractmethod
    def mark_published(self, message_id: OutboxMessageId) -> None: ...

    @abstractmethod
    def record_failure(self, message_id: OutboxMessageId) -> None: ...
