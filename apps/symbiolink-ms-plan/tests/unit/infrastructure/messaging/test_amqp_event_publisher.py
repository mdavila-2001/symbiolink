import json
from dataclasses import dataclass, field
from uuid import uuid4

import pika
import pytest

from plans.domain.exceptions import EventPublishFailedException
from plans.domain.models.identifiers import OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.infrastructure.messaging.amqp_event_publisher import (
    AmqpEventPublisher,
    AmqpPublisherSettings,
)
from plans.infrastructure.messaging.amqp_types import PublishConnection

URL = "amqp://user:secret@broker:5672/%2Fsymbiolink"
EXCHANGE = "symbiolink.events.topic"


@dataclass
class Published:
    exchange: str
    routing_key: str
    body: bytes
    properties: object
    mandatory: bool


@dataclass
class FakePublishChannel:
    fail_with: Exception | None = None
    confirms: int = 0
    published: list[Published] = field(default_factory=list)

    def confirm_delivery(self) -> None:
        self.confirms += 1

    def basic_publish(
        self, exchange: str, routing_key: str, body: bytes, properties: object, mandatory: bool
    ) -> None:
        if self.fail_with is not None:
            raise self.fail_with
        self.published.append(Published(exchange, routing_key, body, properties, mandatory))


class FakePublishConnection:
    def __init__(self, channel: FakePublishChannel) -> None:
        self._channel = channel
        self.is_open = True
        self.close_calls = 0

    def channel(self) -> FakePublishChannel:
        return self._channel

    def close(self) -> None:
        self.close_calls += 1
        self.is_open = False


class Broker:
    """Hands out one connection per connect() call and remembers them all."""

    def __init__(self, channels: list[FakePublishChannel]) -> None:
        self._channels = channels
        self.connections: list[FakePublishConnection] = []
        self.urls: list[str] = []

    def connect(self, url: str) -> PublishConnection:
        self.urls.append(url)
        connection = FakePublishConnection(self._channels[len(self.connections)])
        self.connections.append(connection)
        return connection


def message() -> OutboxMessage:
    return OutboxMessage(
        id=OutboxMessageId(uuid4()),
        aggregate_type="Subscription",
        aggregate_id=str(uuid4()),
        event_type="plan.entitlements.changed",
        payload={"eventType": "plan.entitlements.changed", "payload": {"version": 1}},
    )


def publisher(broker: Broker) -> AmqpEventPublisher:
    return AmqpEventPublisher(AmqpPublisherSettings(URL, EXCHANGE), broker.connect)


def test_given_a_message_when_published_then_exchange_routing_key_and_body_are_the_contract() -> None:
    channel = FakePublishChannel()
    broker = Broker([channel])
    outgoing = message()

    publisher(broker).publish(outgoing)

    sent = channel.published[0]
    assert (sent.exchange, sent.routing_key) == (EXCHANGE, "plan.entitlements.changed")
    assert json.loads(sent.body) == outgoing.payload
    assert sent.mandatory is True
    assert broker.urls == [URL]


def test_given_a_message_when_published_then_it_is_persistent_json_with_the_event_id() -> None:
    channel = FakePublishChannel()
    outgoing = message()

    publisher(Broker([channel])).publish(outgoing)

    properties = channel.published[0].properties
    assert isinstance(properties, pika.BasicProperties)
    assert properties.content_type == "application/json"
    assert properties.delivery_mode == pika.DeliveryMode.Persistent.value
    assert properties.message_id == str(outgoing.id)
    assert properties.type == "plan.entitlements.changed"


def test_given_several_messages_when_published_then_one_connection_with_confirms_is_reused() -> None:
    channel = FakePublishChannel()
    broker = Broker([channel])
    sender = publisher(broker)

    sender.publish(message())
    sender.publish(message())

    assert len(broker.connections) == 1
    assert channel.confirms == 1
    assert len(channel.published) == 2


def test_given_the_broker_rejects_when_published_then_failure_is_domain_level_and_connection_dropped() -> None:
    failing = FakePublishChannel(fail_with=pika.exceptions.UnroutableError([]))
    broker = Broker([failing, FakePublishChannel()])
    sender = publisher(broker)

    with pytest.raises(EventPublishFailedException):
        sender.publish(message())

    assert broker.connections[0].close_calls == 1


def test_given_a_previous_failure_when_published_again_then_it_reconnects() -> None:
    healthy = FakePublishChannel()
    broker = Broker([FakePublishChannel(fail_with=ConnectionResetError("reset")), healthy])
    sender = publisher(broker)
    with pytest.raises(EventPublishFailedException):
        sender.publish(message())

    sender.publish(message())

    assert len(broker.connections) == 2
    assert len(healthy.published) == 1


def test_given_an_open_connection_when_closed_then_it_is_closed_once_and_close_is_safe_twice() -> None:
    broker = Broker([FakePublishChannel()])
    sender = publisher(broker)
    sender.publish(message())

    sender.close()
    sender.close()

    assert broker.connections[0].close_calls == 1
