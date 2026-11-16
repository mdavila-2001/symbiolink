"""payment.succeeded / payment.failed through the real DDL, the DML-only role and a real RabbitMQ."""

import json
import threading
from uuid import UUID, uuid4

import pytest

from plans.container import build_apply_payment_result_use_case
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.infrastructure.messaging.amqp_types import (
    AckChannel,
    AmqpConnection,
    InboundMessage,
)
from plans.infrastructure.messaging.inbox_queue_consumer import (
    AmqpConsumerSettings,
    InboxQueueConsumer,
    open_pika_connection,
)
from plans.infrastructure.messaging.payment_result_handler import PaymentResultMessageHandler
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from plans.infrastructure.persistence.models import (
    InboxEventModel,
    OutboxMessageModel,
    SubscriptionModel,
)
from tests.conftest import BrokerEndpoint
from tests.fakes.messaging import RecordingChannel
from tests.fakes.repositories import STARTED_AT
from tests.integration.test_amqp_end_to_end import (
    DEAD_LETTER_QUEUE,
    EXCHANGE,
    WATCHDOG_SECONDS,
    broker_channel,
    queue_depth,
)

pytestmark = [pytest.mark.integration, pytest.mark.django_db(transaction=True)]

PAYMENT_QUEUE = "plan.payment-result.queue"
TAG = 5
NO_RETRY = RetryPolicy(max_attempts=1, backoff_seconds=0.0)


def provision(tier: PlanTier = PlanTier.BASICO) -> AccountId:
    account = AccountId(uuid4())
    plan = DjangoPlanDefinitionRepository().get_by_tier(tier)
    DjangoSubscriptionRepository().add_if_absent(Subscription.provision(account, plan, STARTED_AT))
    return account


def payment_body(
    account: AccountId, event_type: str = "payment.succeeded", plan: str = "PRO", event_id: UUID | None = None
) -> bytes:
    return json.dumps(
        {
            "eventId": str(event_id or uuid4()),
            "eventType": event_type,
            "paymentId": str(uuid4()),
            "accountId": str(account),
            "planCode": plan,
            "billingPeriod": "MONTHLY",
            "amountMinor": 999,
            "currency": "USD",
            "status": "SUCCEEDED" if event_type == "payment.succeeded" else "FAILED",
        }
    ).encode()


def handler() -> PaymentResultMessageHandler:
    return PaymentResultMessageHandler(build_apply_payment_result_use_case(), NO_RETRY)


def subscription_row(account: AccountId) -> SubscriptionModel:
    return SubscriptionModel.objects.select_related("plan_definition").get(account_id=account)


def test_given_basico_when_payment_succeeds_then_pro_with_entitlements_event_and_inbox_row() -> None:
    account, event = provision(), uuid4()
    channel = RecordingChannel()

    handler().handle(channel, InboundMessage(TAG, payment_body(account, event_id=event)))

    assert subscription_row(account).plan_definition.code == "PRO"
    (outbox,) = OutboxMessageModel.objects.filter(aggregate_id=str(account))
    assert outbox.event_type == "plan.entitlements.changed"
    assert InboxEventModel.objects.filter(event_id=event).count() == 1
    assert channel.acked == [TAG]


def test_given_pro_when_payment_fails_then_past_due_and_plan_kept_then_next_success_reactivates() -> None:
    account = provision(PlanTier.PRO)

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed")))
    overdue = subscription_row(account)
    assert (overdue.status, overdue.plan_definition.code) == ("PAST_DUE", "PRO")
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account)))
    settled = subscription_row(account)
    assert (settled.status, settled.plan_definition.code) == ("ACTIVE", "PRO")


def test_given_the_same_event_twice_when_handled_then_a_single_plan_event() -> None:
    account = provision()
    message = InboundMessage(TAG, payment_body(account, event_id=uuid4()))

    handler().handle(RecordingChannel(), message)
    handler().handle(RecordingChannel(), message)

    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 1


def test_given_free_basico_when_payment_fails_then_account_stays_active() -> None:
    account = provision()

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed")))

    assert subscription_row(account).status == "ACTIVE"


class StopAfter(PaymentResultMessageHandler):
    """Real handler that tells the real channel to stop once `expected` messages were seen."""

    def __init__(self, expected: int) -> None:
        super().__init__(build_apply_payment_result_use_case(), NO_RETRY)
        self._expected = expected
        self._seen = 0

    def handle(self, channel: AckChannel, message: InboundMessage) -> None:
        super().handle(channel, message)
        self._seen += 1
        if self._seen == self._expected:
            getattr(channel, "stop_consuming")()


def consume(broker: BrokerEndpoint, expected: int) -> None:
    opened: list[AmqpConnection] = []

    def connect(url: str) -> AmqpConnection:
        opened.append(open_pika_connection(url))
        return opened[0]

    consumer = InboxQueueConsumer(
        AmqpConsumerSettings(broker.amqp_url, PAYMENT_QUEUE), StopAfter(expected), connect
    )
    watchdog = threading.Timer(
        WATCHDOG_SECONDS, lambda: getattr(opened[0], "add_callback_threadsafe")(opened[0].close)
    )
    watchdog.start()
    try:
        consumer.run()
    finally:
        watchdog.cancel()


def publish(broker: BrokerEndpoint, routing_key: str, body: bytes) -> None:
    with broker_channel(broker) as channel:
        channel.confirm_delivery()
        # mandatory + confirms: raises if definitions.json does not route this key to a queue.
        channel.basic_publish(EXCHANGE, routing_key, body, mandatory=True)


@pytest.fixture
def clean_payment_queues(rabbitmq_broker: BrokerEndpoint) -> BrokerEndpoint:
    with broker_channel(rabbitmq_broker) as channel:
        for queue in (PAYMENT_QUEUE, DEAD_LETTER_QUEUE):
            channel.queue_purge(queue)
    return rabbitmq_broker


def test_given_both_payment_events_on_the_real_exchange_when_consumed_then_plan_and_status_follow(
    clean_payment_queues: BrokerEndpoint,
) -> None:
    upgraded, overdue = provision(), provision(PlanTier.PRO)
    publish(clean_payment_queues, "payment.succeeded", payment_body(upgraded))
    publish(clean_payment_queues, "payment.failed", payment_body(overdue, "payment.failed"))

    consume(clean_payment_queues, expected=2)

    assert subscription_row(upgraded).plan_definition.code == "PRO"
    assert subscription_row(overdue).status == "PAST_DUE"
    assert queue_depth(clean_payment_queues, PAYMENT_QUEUE) == 0
    assert queue_depth(clean_payment_queues, DEAD_LETTER_QUEUE) == 0


def test_given_an_event_for_an_unknown_account_when_consumed_then_it_is_dead_lettered(
    clean_payment_queues: BrokerEndpoint,
) -> None:
    publish(clean_payment_queues, "payment.succeeded", payment_body(AccountId(uuid4())))

    consume(clean_payment_queues, expected=1)

    assert queue_depth(clean_payment_queues, PAYMENT_QUEUE) == 0
    assert queue_depth(clean_payment_queues, DEAD_LETTER_QUEUE) == 1
