import json
from uuid import uuid4

import pytest

from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.infrastructure.messaging.amqp_types import AmqpConnection
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from plans.infrastructure.messaging.user_registered_handler import (
    UserRegisteredMessageHandler,
)
from plans.infrastructure.messaging.user_registered_inbox_consumer import (
    PREFETCH_COUNT,
    AmqpConsumerSettings,
    UserRegisteredInboxConsumer,
)
from tests.fakes.messaging import FakeConnection, FakeConsumerChannel
from tests.fakes.repositories import (
    InMemoryPlanDefinitionRepository,
    InMemoryProcessedEventRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

QUEUE = "plan.user-registered.queue"
URL = "amqp://user:secret@broker:5672/%2Fsymbiolink"


class BrokerDown(Exception):
    pass


def build(channel: FakeConsumerChannel) -> tuple[UserRegisteredInboxConsumer, FakeConnection, list[str]]:
    connection = FakeConnection(channel)
    urls: list[str] = []

    def connect(url: str) -> AmqpConnection:
        urls.append(url)
        return connection

    use_case = ProvisionBasicSubscriptionUseCase(
        ProvisioningPorts(
            inbox=InMemoryProcessedEventRepository(),
            plan_definitions=InMemoryPlanDefinitionRepository(),
            subscriptions=InMemorySubscriptionRepository(),
            unit_of_work=RecordingUnitOfWork(),
        )
    )
    handler = UserRegisteredMessageHandler(use_case, RetryPolicy(max_attempts=1, backoff_seconds=0.0))
    consumer = UserRegisteredInboxConsumer(AmqpConsumerSettings(URL, QUEUE), handler, connect)
    return consumer, connection, urls


def valid_body() -> bytes:
    payload = {"eventId": str(uuid4()), "payload": {"accountId": str(uuid4())}}
    return json.dumps(payload).encode()


def test_given_settings_when_run_then_consumes_the_queue_manually_acked_with_prefetch_one() -> None:
    channel = FakeConsumerChannel(bodies=[])
    consumer, _, urls = build(channel)

    consumer.run()

    assert urls == [URL]
    assert channel.consumed_queue == QUEUE
    assert channel.auto_ack is False
    assert channel.prefetch_count == PREFETCH_COUNT == 1


def test_given_queued_messages_when_run_then_each_is_acked_or_nacked_by_the_handler() -> None:
    channel = FakeConsumerChannel(bodies=[valid_body(), b"garbage"])
    consumer, _, _ = build(channel)

    consumer.run()

    assert channel.acked == [1]
    assert channel.nacked == [(2, False)]


def test_given_clean_exit_when_run_then_connection_is_closed() -> None:
    consumer, connection, _ = build(FakeConsumerChannel(bodies=[]))

    consumer.run()

    assert connection.close_calls == 1


def test_given_failure_while_consuming_when_run_then_connection_is_still_closed() -> None:
    channel = FakeConsumerChannel(bodies=[], start_error=BrokerDown("lost"))
    consumer, connection, _ = build(channel)

    with pytest.raises(BrokerDown):
        consumer.run()

    assert connection.close_calls == 1
