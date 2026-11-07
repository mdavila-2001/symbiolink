from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.provision_basic_subscription_command import (
    ProvisionBasicSubscriptionCommand,
)
from plans.application.use_cases.provision_basic_subscription_use_case import (
    ProvisionBasicSubscriptionUseCase,
    ProvisioningPorts,
)
from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.identifiers import AccountId, EventId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.models.subscription_status import SubscriptionStatus
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    InMemoryPlanDefinitionRepository,
    InMemoryProcessedEventRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

OCCURRED_AT = datetime(2026, 10, 16, 4, 15, tzinfo=UTC)
EVENT_TYPE = "identity.user.registered"


class Harness:
    def __init__(self, plans: InMemoryPlanDefinitionRepository | None = None) -> None:
        self.inbox = InMemoryProcessedEventRepository()
        self.subscriptions = InMemorySubscriptionRepository()
        self.unit_of_work = RecordingUnitOfWork()
        self.use_case = ProvisionBasicSubscriptionUseCase(
            ProvisioningPorts(
                inbox=self.inbox,
                plan_definitions=plans or InMemoryPlanDefinitionRepository(),
                subscriptions=self.subscriptions,
                unit_of_work=self.unit_of_work,
            )
        )


def command(event_id: EventId | None = None, account_id: AccountId | None = None) -> (
    ProvisionBasicSubscriptionCommand
):
    return ProvisionBasicSubscriptionCommand(
        event_id=event_id or EventId(uuid4()),
        event_type=EVENT_TYPE,
        account_id=account_id or AccountId(uuid4()),
        occurred_at=OCCURRED_AT,
    )


def test_given_new_event_when_execute_then_inbox_and_basic_subscription_are_created() -> None:
    harness = Harness()
    request = command()

    harness.use_case.execute(request)

    created = harness.subscriptions.by_account[request.account_id]
    assert request.event_id in harness.inbox.event_ids
    assert created.plan == BASICO_PLAN
    assert created.status is SubscriptionStatus.ACTIVE
    assert created.period.start == OCCURRED_AT
    assert created.period.is_open_ended is True


def test_given_same_event_twice_when_execute_then_second_run_creates_nothing() -> None:
    harness = Harness()
    request = command()

    harness.use_case.execute(request)
    first: Subscription = harness.subscriptions.by_account[request.account_id]
    harness.use_case.execute(request)

    assert harness.subscriptions.by_account == {request.account_id: first}


def test_given_two_events_for_same_account_when_execute_then_single_subscription_kept() -> None:
    harness = Harness()
    account = AccountId(uuid4())

    harness.use_case.execute(command(account_id=account))
    kept = harness.subscriptions.by_account[account]
    harness.use_case.execute(command(account_id=account))

    assert harness.subscriptions.by_account == {account: kept}


def test_given_event_when_execute_then_runs_inside_one_unit_of_work() -> None:
    harness = Harness()

    harness.use_case.execute(command())

    assert (harness.unit_of_work.entered, harness.unit_of_work.exited) == (1, 1)


def test_given_missing_basico_definition_when_execute_then_raises_and_leaves_scope() -> None:
    harness = Harness(InMemoryPlanDefinitionRepository(PRO_PLAN))

    with pytest.raises(PlanDefinitionNotFoundException) as raised:
        harness.use_case.execute(command())

    assert raised.value.tier is PlanTier.BASICO
    assert harness.unit_of_work.exited == 1
