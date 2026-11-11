from uuid import uuid4

from plans.application.use_cases.apply_payment_result_use_case import (
    ApplyPaymentResultUseCase,
    PaymentResultPorts,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.models.subscription_status import SubscriptionStatus
from plans.infrastructure.messaging.amqp_types import InboundMessage
from plans.infrastructure.messaging.payment_result_handler import PaymentResultMessageHandler
from plans.infrastructure.messaging.retry_policy import RetryPolicy
from tests.fakes.messaging import FlakyProcessedEventRepository, RecordingChannel
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    ENTERPRISE_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemoryProcessedEventRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)
from tests.unit.infrastructure.messaging.test_payment_result_message import body

TAG = 11
NO_WAIT = RetryPolicy(max_attempts=2, backoff_seconds=0.0)


class Harness:
    def __init__(self, failures: int = 0) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.channel = RecordingChannel()
        unit_of_work = RecordingUnitOfWork()
        change_plan = ChangePlanUseCase(
            ChangePlanPorts(
                self.subscriptions,
                InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ENTERPRISE_PLAN),
                InMemoryOutboxRepository(),
                unit_of_work,
            )
        )
        inbox = FlakyProcessedEventRepository(InMemoryProcessedEventRepository(), failures)
        use_case = ApplyPaymentResultUseCase(
            PaymentResultPorts(inbox, self.subscriptions, unit_of_work), change_plan
        )
        self.handler = PaymentResultMessageHandler(use_case, NO_WAIT)

    def deliver(self, raw: bytes) -> None:
        self.handler.handle(self.channel, InboundMessage(TAG, raw))


def test_given_paid_event_when_handle_then_plan_changes_and_message_is_acked() -> None:
    harness = Harness()
    account = AccountId(uuid4())
    harness.subscriptions.add_if_absent(Subscription.provision(account, BASICO_PLAN, STARTED_AT))

    harness.deliver(body(accountId=str(account), planCode="PRO"))

    stored = harness.subscriptions.find_by_account(account)
    assert isinstance(stored, Subscription) and stored.plan.tier is PlanTier.PRO
    assert harness.channel.acked == [TAG]


def test_given_failed_event_when_handle_then_past_due_and_acked() -> None:
    harness = Harness()
    account = AccountId(uuid4())
    harness.subscriptions.add_if_absent(Subscription.provision(account, PRO_PLAN, STARTED_AT))

    harness.deliver(body(accountId=str(account), eventType="payment.failed", planCode="PRO"))

    stored = harness.subscriptions.find_by_account(account)
    assert isinstance(stored, Subscription) and stored.status is SubscriptionStatus.PAST_DUE
    assert harness.channel.acked == [TAG]


def test_given_unknown_account_when_handle_then_dead_lettered_without_requeue() -> None:
    harness = Harness()

    harness.deliver(body())

    assert harness.channel.nacked == [(TAG, False)]
    assert harness.channel.acked == []


def test_given_malformed_body_when_handle_then_dead_lettered() -> None:
    harness = Harness()

    harness.deliver(b"{")

    assert harness.channel.nacked == [(TAG, False)]


def test_given_one_transient_database_error_when_handle_then_retried_and_acked() -> None:
    harness = Harness(failures=1)
    account = AccountId(uuid4())
    harness.subscriptions.add_if_absent(Subscription.provision(account, BASICO_PLAN, STARTED_AT))

    harness.deliver(body(accountId=str(account), planCode="PRO"))

    assert harness.channel.acked == [TAG]
