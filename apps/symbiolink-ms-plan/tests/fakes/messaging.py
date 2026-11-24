from dataclasses import dataclass, field

from django.db import OperationalError

from plans.domain.models.identifiers import PaymentId
from plans.domain.models.inbox_event import InboxEvent, InboxRegistration
from plans.domain.ports.processed_event_repository import ProcessedEventRepository
from plans.infrastructure.messaging.amqp_types import MessageCallback


@dataclass
class RecordingChannel:
    """Structural stand-in for the pika channel methods the handler uses."""

    acked: list[int] = field(default_factory=list)
    nacked: list[tuple[int, bool]] = field(default_factory=list)

    def basic_ack(self, delivery_tag: int = 0, multiple: bool = False) -> None:
        self.acked.append(delivery_tag)

    def basic_nack(self, delivery_tag: int = 0, multiple: bool = False, requeue: bool = True) -> None:
        self.nacked.append((delivery_tag, requeue))


class FlakyProcessedEventRepository(ProcessedEventRepository):
    """Fails with a transient database error the first `failures` times it is used."""

    def __init__(self, delegate: ProcessedEventRepository, failures: int) -> None:
        self._delegate = delegate
        self._remaining_failures = failures
        self.calls = 0

    def register_if_new(self, event: InboxEvent) -> InboxRegistration:
        self.calls += 1
        if self._remaining_failures > 0:
            self._remaining_failures -= 1
            raise OperationalError("connection dropped")
        return self._delegate.register_if_new(event)

    def has_payment_event(self, payment_id: PaymentId, event_types: frozenset[str]) -> bool:
        return self._delegate.has_payment_event(payment_id, event_types)


@dataclass(frozen=True)
class Delivery:
    delivery_tag: int


class FakeConsumerChannel(RecordingChannel):
    """Records how the consumer configures the queue and replays queued messages."""

    def __init__(self, bodies: list[bytes], start_error: Exception | None = None) -> None:
        super().__init__()
        self.bodies = bodies
        self.start_error = start_error
        self.prefetch_count = 0
        self.consumed_queue = ""
        self.auto_ack: bool | None = None
        self._callback: MessageCallback | None = None

    def basic_qos(self, prefetch_count: int) -> None:
        self.prefetch_count = prefetch_count

    def basic_consume(self, queue: str, on_message_callback: MessageCallback, auto_ack: bool) -> str:
        self.consumed_queue = queue
        self.auto_ack = auto_ack
        self._callback = on_message_callback
        return "tag"

    def start_consuming(self) -> None:
        if self._callback is not None:
            for index, body in enumerate(self.bodies, start=1):
                self._callback(self, Delivery(index), object(), body)
        if self.start_error is not None:
            raise self.start_error


class FakeConnection:
    def __init__(self, channel: FakeConsumerChannel) -> None:
        self._channel = channel
        self.is_open = True
        self.close_calls = 0

    def channel(self) -> FakeConsumerChannel:
        return self._channel

    def close(self) -> None:
        self.close_calls += 1
        self.is_open = False
