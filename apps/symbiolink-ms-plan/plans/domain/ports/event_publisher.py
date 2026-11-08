from abc import ABC, abstractmethod

from plans.domain.models.outbox_message import OutboxMessage


class EventPublisher(ABC):
    @abstractmethod
    def publish(self, message: OutboxMessage) -> None:
        """Raise EventPublishFailedException when the broker did not confirm the message."""
