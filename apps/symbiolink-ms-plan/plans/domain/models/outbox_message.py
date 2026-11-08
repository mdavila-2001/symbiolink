from collections.abc import Mapping
from dataclasses import dataclass

from plans.domain.models.identifiers import OutboxMessageId


@dataclass(frozen=True)
class OutboxMessage:
    """An integration event waiting to be relayed to the broker.

    `payload` is the complete envelope (eventId, eventType, aggregateId,
    occurredAt, payload), already shaped like the AMQP catalog contract.
    """

    id: OutboxMessageId
    aggregate_type: str
    aggregate_id: str
    event_type: str
    payload: Mapping[str, object]
    attempts: int = 0
