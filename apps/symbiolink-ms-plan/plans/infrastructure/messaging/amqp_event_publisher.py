import json
from dataclasses import dataclass
from typing import Final

import pika

from plans.domain.exceptions import EventPublishFailedException
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.ports.event_publisher import EventPublisher
from plans.infrastructure.messaging.amqp_types import (
    PublishChannel,
    PublishConnection,
    PublishConnectionFactory,
)

JSON_CONTENT_TYPE: Final[str] = "application/json"
PERSISTENT_DELIVERY_MODE: Final = pika.DeliveryMode.Persistent.value  # the broker writes it to disk
BROKER_ERRORS: Final = (pika.exceptions.AMQPError, OSError)


@dataclass(frozen=True)
class AmqpPublisherSettings:
    amqp_url: str
    exchange: str


def open_pika_publish_connection(amqp_url: str) -> PublishConnection:
    connection: PublishConnection = pika.BlockingConnection(pika.URLParameters(amqp_url))
    return connection


class AmqpEventPublisher(EventPublisher):
    """Publishes with confirms and `mandatory`, so an unroutable or unconfirmed
    message raises instead of being silently lost. The connection is opened on
    first use and dropped after any failure, so the next publish reconnects."""

    def __init__(
        self,
        settings: AmqpPublisherSettings,
        connect: PublishConnectionFactory = open_pika_publish_connection,
    ) -> None:
        self._settings = settings
        self._connect = connect
        self._connection: PublishConnection | None = None
        self._channel: PublishChannel | None = None

    def publish(self, message: OutboxMessage) -> None:
        try:
            self._ensure_channel().basic_publish(
                exchange=self._settings.exchange,
                routing_key=message.event_type,
                body=json.dumps(message.payload).encode(),
                properties=_properties(message),
                mandatory=True,
            )
        except BROKER_ERRORS as exc:
            self.close()
            raise EventPublishFailedException(str(exc)) from exc

    def close(self) -> None:
        connection, self._connection, self._channel = self._connection, None, None
        if connection is not None and connection.is_open:
            connection.close()

    def _ensure_channel(self) -> PublishChannel:
        if self._channel is None:
            self._connection = self._connect(self._settings.amqp_url)
            self._channel = self._connection.channel()
            self._channel.confirm_delivery()
        return self._channel


def _properties(message: OutboxMessage) -> object:
    properties: object = pika.BasicProperties(
        content_type=JSON_CONTENT_TYPE,
        delivery_mode=PERSISTENT_DELIVERY_MODE,
        message_id=str(message.id),
        type=message.event_type,
    )
    return properties
