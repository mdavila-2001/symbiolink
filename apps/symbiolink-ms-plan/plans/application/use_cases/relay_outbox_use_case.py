import logging
from dataclasses import dataclass

from plans.domain.exceptions import EventPublishFailedException
from plans.domain.ports.event_publisher import EventPublisher
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.domain.ports.unit_of_work import UnitOfWork

LOGGER = logging.getLogger(__name__)


@dataclass(frozen=True)
class RelayOutboxPorts:
    outbox: OutboxRepository
    publisher: EventPublisher
    unit_of_work: UnitOfWork


class RelayOutboxUseCase:
    """Publishes one batch of pending outbox messages, oldest first.

    At-least-once: a crash after the broker confirmed but before the commit
    republishes the message, which is why consumers keep an inbox. On the first
    broker failure the batch stops, so events of one account never overtake each other.
    """

    def __init__(self, ports: RelayOutboxPorts, batch_size: int) -> None:
        self._ports = ports
        self._batch_size = batch_size

    def execute(self) -> int:
        relayed = 0
        with self._ports.unit_of_work.transaction():
            for message in self._ports.outbox.fetch_pending(self._batch_size):
                try:
                    self._ports.publisher.publish(message)
                except EventPublishFailedException as exc:
                    LOGGER.warning("Relay of %s postponed: %s", message.id, exc)
                    self._ports.outbox.record_failure(message.id)
                    break
                self._ports.outbox.mark_published(message.id)
                relayed += 1
        return relayed
