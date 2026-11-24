"""Typed seam over pika, which ships no type information (see pyproject.toml).

Everything the consumer needs from the broker is described here with Protocols,
so no ``Any`` coming from pika reaches the rest of the code and the handler can
be exercised with in-memory fakes instead of a RabbitMQ.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol


class AckChannel(Protocol):
    def basic_ack(self, delivery_tag: int = 0, multiple: bool = False) -> None: ...

    def basic_nack(
        self, delivery_tag: int = 0, multiple: bool = False, requeue: bool = True
    ) -> None: ...


class DeliveryMethod(Protocol):
    @property
    def delivery_tag(self) -> int: ...


MessageCallback = Callable[[AckChannel, DeliveryMethod, object, bytes], None]


class ConsumerChannel(AckChannel, Protocol):
    def basic_qos(self, prefetch_count: int) -> None: ...

    def basic_consume(
        self, queue: str, on_message_callback: MessageCallback, auto_ack: bool
    ) -> str: ...

    def start_consuming(self) -> None: ...


class AmqpConnection(Protocol):
    @property
    def is_open(self) -> bool: ...

    def channel(self) -> ConsumerChannel: ...

    def close(self) -> None: ...


ConnectionFactory = Callable[[str], AmqpConnection]


@dataclass(frozen=True)
class InboundMessage:
    delivery_tag: int
    body: bytes


class DeliveryHandler(Protocol):
    def handle(self, channel: AckChannel, message: InboundMessage) -> None: ...


class PublishChannel(Protocol):
    def confirm_delivery(self) -> None: ...

    # Mirrors pika's own basic_publish signature (5 parameters); it cannot be bundled.
    def basic_publish(
        self,
        exchange: str,
        routing_key: str,
        body: bytes,
        properties: object,
        mandatory: bool,
    ) -> None: ...


class PublishConnection(Protocol):
    @property
    def is_open(self) -> bool: ...

    def channel(self) -> PublishChannel: ...

    def close(self) -> None: ...


PublishConnectionFactory = Callable[[str], PublishConnection]
