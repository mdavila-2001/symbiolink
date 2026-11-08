from dataclasses import dataclass
from typing import Final

import pika

from plans.infrastructure.messaging.amqp_types import (
    AckChannel,
    AmqpConnection,
    ConnectionFactory,
    DeliveryMethod,
    InboundMessage,
)
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)

PREFETCH_COUNT: Final[int] = 1


@dataclass(frozen=True)
class AmqpConsumerSettings:
    amqp_url: str
    queue_name: str


def open_pika_connection(amqp_url: str) -> AmqpConnection:
    connection: AmqpConnection = pika.BlockingConnection(pika.URLParameters(amqp_url))
    return connection


class UserRegisteredInboxConsumer:
    """Consumes plan.user-registered.queue. The queue, binding and dead-letter
    exchange are declared by infra/rabbitmq/definitions.json; this class only
    consumes, it never declares topology."""

    def __init__(
        self,
        settings: AmqpConsumerSettings,
        handler: UserRegisteredMessageHandler,
        connect: ConnectionFactory = open_pika_connection,
    ) -> None:
        self._settings = settings
        self._handler = handler
        self._connect = connect

    def run(self) -> None:
        connection = self._connect(self._settings.amqp_url)
        try:
            self._consume(connection)
        finally:
            _close(connection)

    def _consume(self, connection: AmqpConnection) -> None:
        channel = connection.channel()
        channel.basic_qos(prefetch_count=PREFETCH_COUNT)
        channel.basic_consume(
            queue=self._settings.queue_name,
            on_message_callback=self._on_message,
            auto_ack=False,
        )
        channel.start_consuming()

    # pika invokes the callback as (channel, method, properties, body): fixed by the library.
    def _on_message(
        self, channel: AckChannel, method: DeliveryMethod, properties: object, body: bytes
    ) -> None:
        self._handler.handle(channel, InboundMessage(method.delivery_tag, body))


def _close(connection: AmqpConnection) -> None:
    if connection.is_open:
        connection.close()
