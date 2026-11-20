"""payment.succeeded / payment.failed through the real DDL, the DML-only role and a real RabbitMQ."""

import json
import threading
from concurrent.futures import ThreadPoolExecutor
from uuid import UUID, uuid4

import pytest

from plans.application.dto.apply_payment_result_command import (
    ApplyPaymentResultCommand,
    PaymentOutcome,
)
from plans.application.use_cases.apply_payment_result_use_case import (
    ApplyPaymentResultUseCase,
    PaymentResultPorts,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.container import build_apply_payment_result_use_case
from plans.domain.models.identifiers import NO_PAYMENT_ID, AccountId, EventId, PaymentId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from tests.fakes.outbox import InMemoryOutboxRepository
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.adapters.django_processed_event_repository import (
    DjangoProcessedEventRepository,
)
from plans.infrastructure.adapters.django_subscription_repository import (
    DjangoSubscriptionRepository,
)
from plans.infrastructure.adapters.django_unit_of_work import DjangoUnitOfWork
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


def provision(
    tier: PlanTier = PlanTier.BASICO, payment_id: PaymentId = NO_PAYMENT_ID
) -> AccountId:
    account = AccountId(uuid4())
    plan = DjangoPlanDefinitionRepository().get_by_tier(tier)
    sub = Subscription.provision(account, plan, STARTED_AT)
    if tier is not PlanTier.BASICO and payment_id != NO_PAYMENT_ID:
        sub = sub.settle_payment(STARTED_AT, payment_id)
    DjangoSubscriptionRepository().add_if_absent(sub)
    return account


def payment_body(
    account: AccountId,
    event_type: str = "payment.succeeded",
    plan: str = "PRO",
    event_id: UUID | None = None,
    payment_id: UUID | None = None,
    occurred_at: str | None = "2026-11-16T20:15:00Z",
) -> bytes:
    payload: dict[str, object] = {
        "eventId": str(event_id or uuid4()),
        "eventType": event_type,
        "paymentId": str(payment_id or uuid4()),
        "accountId": str(account),
        "planCode": plan,
        "billingPeriod": "MONTHLY",
        "amountMinor": 999,
        "currency": "USD",
        "status": "SUCCEEDED" if event_type == "payment.succeeded" else "FAILED",
    }
    if occurred_at is not None:
        payload["occurredAt"] = occurred_at
    if event_type == "payment.refunded":
        payload["refundedAmountMinor"] = 666
        payload["status"] = "REFUNDED"
    return json.dumps(payload).encode()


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


def test_given_paid_month_running_when_payment_fails_then_account_stays_active_pro() -> None:
    account = provision(PlanTier.PRO, PaymentId(uuid4()))

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed")))

    row = subscription_row(account)
    assert (row.status, row.plan_definition.code, row.past_due_since) == ("ACTIVE", "PRO", None)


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


def test_given_pro_when_payment_refunded_then_basico_entitlements_event_and_idempotent() -> None:
    payment_id = PaymentId(uuid4())
    account, bystander = provision(PlanTier.PRO, payment_id), provision(PlanTier.ENTERPRISE, PaymentId(uuid4()))
    event_id = uuid4()
    message = InboundMessage(
        TAG, payment_body(account, "payment.refunded", event_id=event_id, payment_id=payment_id)
    )

    handler().handle(RecordingChannel(), message)
    handler().handle(RecordingChannel(), message)

    row = subscription_row(account)
    assert (row.plan_definition.code, row.status) == ("BASICO", "ACTIVE")
    assert (row.current_period_end, row.cancel_at_period_end, row.past_due_since) == (None, False, None)
    assert row.last_payment_id is None
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 1
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 1
    assert subscription_row(bystander).plan_definition.code == "ENTERPRISE"


def test_given_mismatched_tier_or_historical_or_null_payment_when_refunded_then_subscription_kept() -> None:
    ent_account = provision(PlanTier.ENTERPRISE, PaymentId(uuid4()))
    pro_account = provision(PlanTier.PRO, PaymentId(uuid4()))
    same_tier_account = provision(PlanTier.PRO, PaymentId(uuid4()))
    null_payment_account = provision(PlanTier.PRO, NO_PAYMENT_ID)

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(ent_account, "payment.refunded", plan="PRO")))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(pro_account, "payment.refunded", plan="ENTERPRISE")))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(same_tier_account, "payment.refunded", plan="PRO")))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(null_payment_account, "payment.refunded", plan="PRO")))

    assert subscription_row(ent_account).plan_definition.code == "ENTERPRISE"
    assert subscription_row(pro_account).plan_definition.code == "PRO"
    assert subscription_row(same_tier_account).plan_definition.code == "PRO"
    assert subscription_row(null_payment_account).plan_definition.code == "PRO"
    for acc in (ent_account, pro_account, same_tier_account, null_payment_account):
        assert OutboxMessageModel.objects.filter(aggregate_id=str(acc)).count() == 0


def test_given_out_of_order_events_when_consumed_then_refunded_payment_never_reactivates_and_late_fail_ignored() -> None:
    account = provision(PlanTier.BASICO)
    refunded_pid, settled_pid = uuid4(), uuid4()

    # 1. Refund arrives before succeeded -> must block late succeeded and late failed
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.refunded", payment_id=refunded_pid)))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=refunded_pid)))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed", payment_id=refunded_pid)))
    assert subscription_row(account).plan_definition.code == "BASICO"
    assert subscription_row(account).status == "ACTIVE"
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0

    # 2. Succeeded arrives, then late failed for the same payment -> must stay ACTIVE PRO
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=settled_pid)))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed", payment_id=settled_pid)))
    settled = subscription_row(account)
    assert (settled.plan_definition.code, settled.status, settled.last_payment_id) == ("PRO", "ACTIVE", settled_pid)


def test_given_concurrent_succeeded_and_refund_for_same_payment_when_run_then_consistent_final_state() -> None:
    account = provision(PlanTier.BASICO)
    payment_id = uuid4()
    barrier = threading.Barrier(2)

    def run_event(event_type: str) -> None:
        barrier.wait(timeout=5)
        handler().handle(
            RecordingChannel(),
            InboundMessage(TAG, payment_body(account, event_type, payment_id=payment_id)),
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(run_event, "payment.succeeded")
        f2 = pool.submit(run_event, "payment.refunded")
        f1.result(timeout=10)
        f2.result(timeout=10)

    final_row = subscription_row(account)
    assert final_row.plan_definition.code == "BASICO"
    assert final_row.last_payment_id is None
    assert InboxEventModel.objects.filter(payment_id=payment_id).count() == 2


def test_given_p2_active_when_older_p1_failed_or_succeeded_arrives_then_p2_preserved() -> None:
    account = provision(PlanTier.BASICO)
    p1, p2, p3 = uuid4(), uuid4(), uuid4()
    t1, t2, t3 = "2026-11-16T20:00:00Z", "2026-11-16T20:10:00Z", "2026-12-16T20:10:00Z"

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=p2, occurred_at=t2)))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed", payment_id=p1, occurred_at=t1)))
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=p1, occurred_at=t1)))

    mid = subscription_row(account)
    assert (mid.plan_definition.code, mid.status, mid.last_payment_id) == ("PRO", "ACTIVE", p2)

    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed", payment_id=p3, occurred_at=t3)))
    assert subscription_row(account).status == "PAST_DUE"


def test_given_p1_succeeded_and_p2_failed_when_older_p3_succeeded_arrives_then_remains_past_due() -> None:
    account = provision(PlanTier.BASICO)
    p1, p2, p3 = uuid4(), uuid4(), uuid4()
    t1, t2, t3 = "2026-11-16T10:00:00Z", "2026-12-16T11:00:00Z", "2026-12-16T10:30:00Z"

    # 1. P1 succeeded on 16 Nov 10:00: November is paid until 16 Dec 10:00
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=p1, occurred_at=t1)))
    # 2. P2 failed on 16 Dec 11:00, after the paid month ended -> PAST_DUE
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.failed", payment_id=p2, occurred_at=t2)))
    assert subscription_row(account).status == "PAST_DUE"

    # 3. P3 succeeded at 10:30 (older than P2 failure) -> must NOT reactivate
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=p3, occurred_at=t3)))
    row = subscription_row(account)
    assert row.status == "PAST_DUE"
    assert row.last_payment_id == p1

    # 4. P4 succeeded at 11:30 (newer than P2 failure) -> must settle to ACTIVE
    p4 = uuid4()
    t4 = "2026-12-16T11:30:00Z"
    handler().handle(RecordingChannel(), InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=p4, occurred_at=t4)))
    row_after = subscription_row(account)
    assert row_after.status == "ACTIVE"
    assert row_after.last_payment_id == p4



def test_given_legacy_event_without_occurred_at_when_handled_then_inbox_recorded_and_subscription_untouched() -> None:
    account = provision(PlanTier.BASICO)
    event_id = uuid4()
    channel = RecordingChannel()

    handler().handle(
        channel,
        InboundMessage(TAG, payment_body(account, "payment.succeeded", event_id=event_id, occurred_at=None)),
    )

    assert subscription_row(account).plan_definition.code == "BASICO"
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 1
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0
    assert channel.acked == [TAG]


def test_given_concurrent_distinct_payments_p1_and_p2_when_run_then_newer_p2_wins() -> None:
    account = provision(PlanTier.BASICO)
    p1, p2 = uuid4(), uuid4()
    barrier = threading.Barrier(2)

    def run_payment(pid: UUID, occurred_at: str) -> None:
        barrier.wait(timeout=5)
        handler().handle(
            RecordingChannel(),
            InboundMessage(TAG, payment_body(account, "payment.succeeded", payment_id=pid, occurred_at=occurred_at)),
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(run_payment, p1, "2026-11-16T20:00:00Z")
        f2 = pool.submit(run_payment, p2, "2026-11-16T20:10:00Z")
        f1.result(timeout=10)
        f2.result(timeout=10)

    final_row = subscription_row(account)
    assert (final_row.plan_definition.code, final_row.status, final_row.last_payment_id) == ("PRO", "ACTIVE", p2)


def test_given_already_basico_when_payment_refunded_then_acked_without_outbox_event() -> None:
    account, event_id = provision(PlanTier.BASICO), uuid4()
    channel = RecordingChannel()

    handler().handle(channel, InboundMessage(TAG, payment_body(account, "payment.refunded", event_id=event_id)))

    assert subscription_row(account).plan_definition.code == "BASICO"
    assert OutboxMessageModel.objects.filter(aggregate_id=str(account)).count() == 0
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 1
    assert channel.acked == [TAG]


class _FailingOutbox(InMemoryOutboxRepository):
    def append(self, message: OutboxMessage) -> None:
        raise RuntimeError("simulated outbox write failure")


def test_given_outbox_failure_when_applying_refund_then_subscription_and_inbox_roll_back() -> None:
    payment_id = PaymentId(uuid4())
    account, event_id = provision(PlanTier.PRO, payment_id), uuid4()
    uow = DjangoUnitOfWork()
    subs = DjangoSubscriptionRepository()
    change_plan = ChangePlanUseCase(
        ChangePlanPorts(subs, DjangoPlanDefinitionRepository(), _FailingOutbox(), uow)
    )
    use_case = ApplyPaymentResultUseCase(
        PaymentResultPorts(DjangoProcessedEventRepository(), subs, uow), change_plan
    )
    cmd = ApplyPaymentResultCommand(
        EventId(event_id),
        "payment.refunded",
        account,
        PaymentOutcome.REFUNDED,
        PlanTier.PRO,
        STARTED_AT,
        payment_id=payment_id,
    )

    with pytest.raises(RuntimeError):
        use_case.execute(cmd)

    assert subscription_row(account).plan_definition.code == "PRO"
    assert InboxEventModel.objects.filter(event_id=event_id).count() == 0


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
    refund_pid = PaymentId(uuid4())
    upgraded, overdue, refunded = (
        provision(),
        provision(PlanTier.PRO, PaymentId(uuid4())),
        provision(PlanTier.PRO, refund_pid),
    )
    publish(clean_payment_queues, "payment.succeeded", payment_body(upgraded))
    publish(
        clean_payment_queues,
        "payment.failed",
        payment_body(overdue, "payment.failed", occurred_at="2026-12-02T09:00:00Z"),
    )
    publish(
        clean_payment_queues,
        "payment.refunded",
        payment_body(refunded, "payment.refunded", payment_id=refund_pid),
    )

    consume(clean_payment_queues, expected=3)

    assert subscription_row(upgraded).plan_definition.code == "PRO"
    assert subscription_row(overdue).status == "PAST_DUE"
    assert subscription_row(refunded).plan_definition.code == "BASICO"
    assert queue_depth(clean_payment_queues, PAYMENT_QUEUE) == 0
    assert queue_depth(clean_payment_queues, DEAD_LETTER_QUEUE) == 0


def test_given_an_event_for_an_unknown_account_when_consumed_then_it_is_dead_lettered(
    clean_payment_queues: BrokerEndpoint,
) -> None:
    publish(clean_payment_queues, "payment.succeeded", payment_body(AccountId(uuid4())))

    consume(clean_payment_queues, expected=1)

    assert queue_depth(clean_payment_queues, PAYMENT_QUEUE) == 0
    assert queue_depth(clean_payment_queues, DEAD_LETTER_QUEUE) == 1
