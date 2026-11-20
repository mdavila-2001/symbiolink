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


def test_given_paid_month_ended_unpaid_when_expire_runs_then_past_due_keeping_the_paid_plan() -> None:
    harness = Harness()
    account = harness.add(
        Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).settle_payment(STARTED_AT)
    )
    due = STARTED_AT + timedelta(days=30)

    still_paid = harness.use_case.execute(lambda: due - timedelta(minutes=1))
    assert (still_paid, harness.subscription_of(account).status) == (0, SubscriptionStatus.ACTIVE)

    expired = harness.use_case.execute(lambda: due + timedelta(hours=1))

    stored = harness.subscription_of(account)
    assert expired == 0
    assert (stored.plan.tier, stored.status, stored.past_due_since) == (
        PlanTier.PRO,
        SubscriptionStatus.PAST_DUE,
        due,
    )
    assert harness.outbox.messages == []


def test_given_unpaid_month_when_grace_runs_out_then_downgrades_to_basico_once() -> None:
    harness = Harness()
    account = harness.add(
        Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).settle_payment(STARTED_AT)
    )
    due = STARTED_AT + timedelta(days=30)
    harness.use_case.execute(lambda: due)

    within_grace = harness.use_case.execute(lambda: due + timedelta(days=6))
    grace_over = harness.use_case.execute(lambda: due + timedelta(days=7))
    again = harness.use_case.execute(lambda: due + timedelta(days=8))

    assert (within_grace, grace_over, again) == (0, 1, 0)
    stored = harness.subscription_of(account)
    assert (stored.plan.tier, stored.status) == (PlanTier.BASICO, SubscriptionStatus.ACTIVE)
    assert len(harness.outbox.messages) == 1


def test_given_unpaid_month_never_marked_when_worker_first_runs_after_grace_then_downgrades() -> None:
    harness = Harness()
    account = harness.add(
        Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT).settle_payment(STARTED_AT)
    )

    expired = harness.use_case.execute(lambda: STARTED_AT + timedelta(days=40))

    assert expired == 1
    assert harness.subscription_of(account).plan.tier is PlanTier.BASICO
