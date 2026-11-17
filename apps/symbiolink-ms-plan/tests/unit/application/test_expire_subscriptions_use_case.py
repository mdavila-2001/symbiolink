from datetime import timedelta
from uuid import uuid4

from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.expire_subscriptions_use_case import (
    ExpireSubscriptionsPorts,
    ExpireSubscriptionsUseCase,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import NOT_PAST_DUE, Subscription
from plans.domain.models.subscription_status import SubscriptionStatus
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    ENTERPRISE_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)


class Harness:
    def __init__(self) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.outbox = InMemoryOutboxRepository()
        unit_of_work = RecordingUnitOfWork()
        change_plan = ChangePlanUseCase(
            ChangePlanPorts(
                subscriptions=self.subscriptions,
                plan_definitions=InMemoryPlanDefinitionRepository(
                    BASICO_PLAN, PRO_PLAN, ENTERPRISE_PLAN
                ),
                outbox=self.outbox,
                unit_of_work=unit_of_work,
            )
        )
        self.use_case = ExpireSubscriptionsUseCase(
            ExpireSubscriptionsPorts(
                subscriptions=self.subscriptions,
                unit_of_work=unit_of_work,
            ),
            change_plan,
            grace_period_days=7,
        )

    def add(self, subscription: Subscription) -> AccountId:
        self.subscriptions.add_if_absent(subscription)
        return subscription.account_id

    def subscription_of(self, account: AccountId) -> Subscription:
        found = self.subscriptions.find_by_account(account)
        assert isinstance(found, Subscription)
        return found


def test_given_past_due_for_8_days_when_expire_runs_then_downgrades_to_basico_and_emits_event() -> None:
    harness = Harness()
    overdue = Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).fail_payment(
        STARTED_AT
    )
    account = harness.add(overdue)

    expired = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=8))

    assert expired == 1
    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert stored.status is SubscriptionStatus.ACTIVE
    assert stored.past_due_since == NOT_PAST_DUE
    assert len(harness.outbox.messages) == 1


def test_given_past_due_for_6_days_when_expire_runs_then_nothing_changes() -> None:
    harness = Harness()
    overdue = Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).fail_payment(
        STARTED_AT
    )
    account = harness.add(overdue)

    expired = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=6))

    assert expired == 0
    assert harness.subscription_of(account).plan.tier is PlanTier.PRO
    assert harness.outbox.messages == []


def test_given_canceled_subscription_after_period_end_when_expire_runs_then_downgrades_once() -> None:
    harness = Harness()
    canceled = (
        Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT)
        .settle_payment(STARTED_AT)
        .mark_cancel_at_period_end()
    )
    account = harness.add(canceled)

    before_end = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=29))
    assert before_end == 0

    at_end_first = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=30))
    at_end_second = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=30))

    assert (at_end_first, at_end_second) == (1, 0)
    stored = harness.subscription_of(account)
    assert stored.plan.tier is PlanTier.BASICO
    assert stored.cancel_at_period_end is False
    assert stored.period.is_open_ended is True
    assert len(harness.outbox.messages) == 1
