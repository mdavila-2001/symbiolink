from datetime import datetime, timedelta
from uuid import uuid4

from django.db import OperationalError

from plans.application.use_cases.broadcast_tier_limits_use_case import (
    BroadcastLimitsPorts,
    BroadcastTierLimitsUseCase,
)
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.application.use_cases.expire_subscriptions_use_case import (
    ExpireSubscriptionsPorts,
    ExpireSubscriptionsUseCase,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import DEFAULT_GRACE_PERIOD_DAYS, NOT_PAST_DUE, Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.infrastructure.messaging.subscription_expiry_worker import SubscriptionExpiryWorker
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

POLL = 10.0


class StopAfter:
    def __init__(self, iterations: int) -> None:
        self._remaining = iterations

    def __call__(self) -> bool:
        self._remaining -= 1
        return self._remaining < 0


class Sleeps:
    def __init__(self) -> None:
        self.durations: list[float] = []

    def __call__(self, seconds: float) -> None:
        self.durations.append(seconds)


def build_worker(
    subscriptions: InMemorySubscriptionRepository, sleeps: Sleeps
) -> SubscriptionExpiryWorker:
    unit_of_work = RecordingUnitOfWork()
    outbox = InMemoryOutboxRepository()
    change_plan = ChangePlanUseCase(
        ChangePlanPorts(
            subscriptions=subscriptions,
            plan_definitions=InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN),
            outbox=outbox,
            unit_of_work=unit_of_work,
        )
    )
    use_case = ExpireSubscriptionsUseCase(
        ExpireSubscriptionsPorts(subscriptions=subscriptions, unit_of_work=unit_of_work),
        change_plan,
    )
    broadcast = BroadcastTierLimitsUseCase(
        BroadcastLimitsPorts(
            InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN),
            subscriptions,
            outbox,
            unit_of_work,
        ),
        PlanStrategyRegistry.with_defaults(),
    )
    return SubscriptionExpiryWorker(use_case, broadcast, POLL, sleeps)


def test_given_due_subscription_when_worker_runs_then_it_expires_and_sleeps() -> None:
    subscriptions = InMemorySubscriptionRepository()
    overdue = Subscription.provision(
        AccountId(uuid4()), PRO_PLAN, STARTED_AT - timedelta(days=10)
    ).fail_payment(STARTED_AT - timedelta(days=10))
    subscriptions.add_if_absent(overdue)
    sleeps = Sleeps()

    build_worker(subscriptions, sleeps).run(StopAfter(2))

    assert sleeps.durations == [POLL, POLL]


class OutageSubscriptionRepository(InMemorySubscriptionRepository):
    def list_expiry_candidates(
        self,
        now: datetime = NOT_PAST_DUE,
        grace_period_days: int = DEFAULT_GRACE_PERIOD_DAYS,
    ) -> list[AccountId]:
        raise OperationalError("database went away")


def test_given_transient_db_error_when_worker_runs_then_it_survives_and_sleeps() -> None:
    sleeps = Sleeps()

    build_worker(OutageSubscriptionRepository(), sleeps).run(StopAfter(2))

    assert sleeps.durations == [POLL, POLL]
