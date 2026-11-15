"""The pika code against a real RabbitMQ with the project's own topology."""

import json
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from uuid import UUID, uuid4

import pika
import pytest
from django.test import Client

from plans.application.use_cases.relay_outbox_use_case import RelayOutboxPorts, RelayOutboxUseCase
from plans.container import build_provision_basic_subscription_use_case
from plans.domain.exceptions import EventPublishFailedException
from plans.domain.models.identifiers import AccountId, OutboxMessageId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.infrastructure.adapters.django_outbox_repository import DjangoOutboxRepository
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.infrastructure.adapters.django_unit_of_work import DjangoUnitOfWork
from plans.infrastructure.messaging.amqp_event_publisher import (
    AmqpEventPublisher,
    AmqpPublisherSettings,
)
from plans.infrastructure.messaging.amqp_types import AckChannel, AmqpConnection, InboundMessage
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from plans.infrastructure.messaging.user_registered_handler import UserRegisteredMessageHandler
from plans.infrastructure.messaging.inbox_queue_consumer import (
    AmqpConsumerSettings,
    InboxQueueConsumer,
    open_pika_connection,
)
from plans.infrastructure.persistence.models import OutboxMessageModel, SubscriptionModel
from plans.interfaces.api.security import ACCOUNT_ID_HEADER
from tests.conftest import BrokerEndpoint
from tests.fakes.repositories import STARTED_AT

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

EXCHANGE = "symbiolink.events.topic"
USER_REGISTERED_QUEUE = "plan.user-registered.queue"
ENTITLEMENTS_QUEUE = "profile.entitlements-changed.queue"
DEAD_LETTER_QUEUE = "symbiolink.dead-letter.queue"
WATCHDOG_SECONDS = 30.0


@contextmanager
def broker_channel(broker: BrokerEndpoint) -> Iterator[pika.adapters.blocking_connection.BlockingChannel]:
    connection = pika.BlockingConnection(pika.URLParameters(broker.amqp_url))
    try:
        yield connection.channel()
    finally:
        connection.close()


def purge_everything(broker: BrokerEndpoint) -> None:
    with broker_channel(broker) as channel:
        for queue in (USER_REGISTERED_QUEUE, ENTITLEMENTS_QUEUE, DEAD_LETTER_QUEUE):
            channel.queue_purge(queue)


@pytest.fixture(autouse=True)
def clean_broker(rabbitmq_broker: BrokerEndpoint) -> BrokerEndpoint:
    purge_everything(rabbitmq_broker)
    return rabbitmq_broker


def publish_registration(broker: BrokerEndpoint, body: bytes) -> None:
    with broker_channel(broker) as channel:
        channel.confirm_delivery()
        # mandatory + confirms: raises if the topology did not route it to a queue.
        channel.basic_publish(EXCHANGE, "identity.user.registered", body, mandatory=True)


def registration_body(event_id: UUID, account_id: UUID) -> bytes:
    envelope = {
        "eventId": str(event_id),
        "eventType": "identity.user.registered",
        "aggregateId": str(account_id),
        "occurredAt": "2026-10-16T04:15:00Z",
        "payload": {"accountId": str(account_id), "email": "developer@symbiolink.io", "role": "ROLE_USER"},
    }
    return json.dumps(envelope).encode()


class StopAfter(UserRegisteredMessageHandler):
    """Real handler that tells the real channel to stop once `expected` messages were seen."""

    def __init__(self, expected: int) -> None:
        super().__init__(build_provision_basic_subscription_use_case(), RetryPolicy(1, 0.0))
        self._expected = expected
        self._seen = 0

    def handle(self, channel: AckChannel, message: InboundMessage) -> None:
        super().handle(channel, message)
        self._seen += 1
        if self._seen == self._expected:
            getattr(channel, "stop_consuming")()


def consume(broker: BrokerEndpoint, expected: int) -> None:
    """Runs the real consumer; a watchdog closes the connection if it would hang."""
    opened: list[AmqpConnection] = []

    def connect(url: str) -> AmqpConnection:
        opened.append(open_pika_connection(url))
        return opened[0]

    consumer = InboxQueueConsumer(
        AmqpConsumerSettings(broker.amqp_url, USER_REGISTERED_QUEUE), StopAfter(expected), connect
    )
    watchdog = threading.Timer(
        WATCHDOG_SECONDS, lambda: getattr(opened[0], "add_callback_threadsafe")(opened[0].close)
    )
    watchdog.start()
    try:
        consumer.run()
    finally:
        watchdog.cancel()


def queue_depth(broker: BrokerEndpoint, queue: str) -> int:
    with broker_channel(broker) as channel:
        depth: int = channel.queue_declare(queue, passive=True).method.message_count
        return depth


def test_given_a_registration_on_the_real_queue_when_consumed_then_subscription_created_and_acked(
    clean_broker: BrokerEndpoint,
) -> None:
    account = uuid4()
    publish_registration(clean_broker, registration_body(uuid4(), account))

    consume(clean_broker, expected=1)

    subscription = SubscriptionModel.objects.get(account_id=account)
    assert subscription.plan_definition.code == "BASICO"
    assert queue_depth(clean_broker, USER_REGISTERED_QUEUE) == 0
    assert queue_depth(clean_broker, DEAD_LETTER_QUEUE) == 0


def test_given_a_redelivered_event_when_consumed_then_one_subscription_and_both_acked(
    clean_broker: BrokerEndpoint,
) -> None:
    account, event = uuid4(), uuid4()
    publish_registration(clean_broker, registration_body(event, account))
    publish_registration(clean_broker, registration_body(event, account))

    consume(clean_broker, expected=2)

    assert SubscriptionModel.objects.filter(account_id=account).count() == 1
    assert queue_depth(clean_broker, USER_REGISTERED_QUEUE) == 0


def test_given_a_corrupt_message_when_consumed_then_it_is_dead_lettered_not_requeued(
    clean_broker: BrokerEndpoint,
) -> None:
    publish_registration(clean_broker, b"{this is not json")

    consume(clean_broker, expected=1)

    assert queue_depth(clean_broker, USER_REGISTERED_QUEUE) == 0
    with broker_channel(clean_broker) as channel:
        method, _, body = channel.basic_get(DEAD_LETTER_QUEUE, auto_ack=True)
    assert method is not None
    assert body == b"{this is not json"


def provision_and_upgrade() -> AccountId:
    from datetime import UTC, datetime

    from plans.application.dto.change_plan_command import ChangePlanCommand
    from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
    from plans.domain.models.plan_transition import UPGRADE_TO_PRO

    account = AccountId(uuid4())
    plan = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.BASICO)
    DjangoSubscriptionRepository().add_if_absent(Subscription.provision(account, plan, STARTED_AT))
    ChangePlanUseCase(
        ChangePlanPorts(
            DjangoSubscriptionRepository(),
            DjangoPlanDefinitionRepository(),
            DjangoOutboxRepository(),
            DjangoUnitOfWork(),
        )
    ).execute(ChangePlanCommand(account, UPGRADE_TO_PRO, datetime.now(UTC)))
    return account


def relay(settings: AmqpPublisherSettings) -> tuple[int, AmqpEventPublisher]:
    publisher = AmqpEventPublisher(settings)
    ports = RelayOutboxPorts(DjangoOutboxRepository(), publisher, DjangoUnitOfWork())
    return RelayOutboxUseCase(ports, batch_size=10).execute(), publisher


def test_given_an_upgrade_when_relayed_then_the_event_reaches_profiles_queue_with_the_contract(
    clean_broker: BrokerEndpoint,
) -> None:
    account = provision_and_upgrade()

    relayed, publisher = relay(AmqpPublisherSettings(clean_broker.amqp_url, EXCHANGE))
    publisher.close()

    assert relayed == 1
    with broker_channel(clean_broker) as channel:
        method, properties, body = channel.basic_get(ENTITLEMENTS_QUEUE, auto_ack=True)
    assert method is not None
    envelope = json.loads(body)
    assert envelope["eventType"] == "plan.entitlements.changed"
    assert envelope["payload"]["accountId"] == str(account)
    assert (envelope["payload"]["tier"], envelope["payload"]["version"]) == ("PRO", 1)
    assert properties.message_id == envelope["eventId"]
    assert properties.delivery_mode == pika.DeliveryMode.Persistent.value
    assert OutboxMessageModel.objects.get(aggregate_id=str(account)).published_at is not None


def test_given_an_unknown_exchange_when_relayed_then_the_event_stays_pending_with_an_attempt(
    clean_broker: BrokerEndpoint,
) -> None:
    account = provision_and_upgrade()

    relayed, publisher = relay(AmqpPublisherSettings(clean_broker.amqp_url, "no.such.exchange"))
    publisher.close()

    stored = OutboxMessageModel.objects.get(aggregate_id=str(account))
    assert relayed == 0
    assert (stored.published_at, stored.attempts) == (None, 1)


def test_given_no_binding_for_the_routing_key_when_published_then_the_broker_rejection_is_surfaced(
    clean_broker: BrokerEndpoint,
) -> None:
    publisher = AmqpEventPublisher(AmqpPublisherSettings(clean_broker.amqp_url, EXCHANGE))
    unrouted = OutboxMessage(
        id=OutboxMessageId(uuid4()),
        aggregate_type="Subscription",
        aggregate_id=str(uuid4()),
        event_type="plan.nobody.listens",
        payload={"eventType": "plan.nobody.listens"},
    )

    with pytest.raises(EventPublishFailedException):
        publisher.publish(unrouted)
    publisher.close()
