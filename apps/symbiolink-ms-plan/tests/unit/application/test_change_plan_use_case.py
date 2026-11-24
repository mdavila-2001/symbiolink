from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.use_cases.change_plan_use_case import ChangePlanPorts, ChangePlanUseCase
from plans.domain.exceptions import (
    InvalidPlanTransitionException,
    PlanDefinitionNotFoundException,
    SubscriptionNotReadyException,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.outbox_message import OutboxMessage
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_transition import (
    DOWNGRADE_TO_BASICO,
    UPGRADE_TO_PRO,
    PlanTransition,
)
from plans.domain.models.subscription import Subscription
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

NOW = datetime(2026, 11, 7, 15, 30, tzinfo=UTC)


class Harness:
    def __init__(self, plans: InMemoryPlanDefinitionRepository | None = None) -> None:
        self.subscriptions = InMemorySubscriptionRepository()
        self.outbox = InMemoryOutboxRepository()
        self.unit_of_work = RecordingUnitOfWork()
        self.use_case = ChangePlanUseCase(
            ChangePlanPorts(
                subscriptions=self.subscriptions,
                plan_definitions=plans or InMemoryPlanDefinitionRepository(),
                outbox=self.outbox,
                unit_of_work=self.unit_of_work,
            )
        )

    def subscribe(self, plan_definition: Subscription) -> AccountId:
        self.subscriptions.add_if_absent(plan_definition)
        return plan_definition.account_id


def basico_account(harness: Harness) -> AccountId:
    return harness.subscribe(Subscription.provision(AccountId(uuid4()), BASICO_PLAN, STARTED_AT))


def pro_account(harness: Harness) -> AccountId:
    return harness.subscribe(Subscription.provision(AccountId(uuid4()), PRO_PLAN, STARTED_AT))


def version_of(message: OutboxMessage) -> object:
    body = message.payload["payload"]
    assert isinstance(body, dict)
    return body["version"]


def run(harness: Harness, account: AccountId, transition: PlanTransition) -> None:
    harness.use_case.execute(ChangePlanCommand(account, transition, NOW))


def test_given_basico_when_upgrade_then_plan_is_pro_and_one_event_is_recorded() -> None:
    harness = Harness()
    account = basico_account(harness)

    run(harness, account, UPGRADE_TO_PRO)

    assert harness.subscriptions.by_account[account].plan.tier is PlanTier.PRO
    assert [m.event_type for m in harness.outbox.messages] == ["plan.entitlements.changed"]


def test_given_pro_when_downgrade_then_plan_is_basico_with_basic_rights_in_the_event() -> None:
    harness = Harness()
    account = pro_account(harness)

    run(harness, account, DOWNGRADE_TO_BASICO)

    assert harness.subscriptions.by_account[account].plan.tier is PlanTier.BASICO
    body = harness.outbox.messages[0].payload["payload"]
    assert isinstance(body, dict)
    assert (body["tier"], body["maxProfiles"], body["maxActiveLinks"]) == ("BASICO", 1, 5)


def test_given_successive_changes_when_run_then_event_versions_increase_from_one() -> None:
    harness = Harness()
    account = basico_account(harness)

    run(harness, account, UPGRADE_TO_PRO)
    run(harness, account, DOWNGRADE_TO_BASICO)
    run(harness, account, UPGRADE_TO_PRO)

    versions = [version_of(message) for message in harness.outbox.messages]
    assert versions == [1, 2, 3]


def test_given_a_change_when_run_then_it_happens_inside_one_unit_of_work() -> None:
    harness = Harness()
    account = basico_account(harness)

    run(harness, account, UPGRADE_TO_PRO)

    assert (harness.unit_of_work.entered, harness.unit_of_work.exited) == (1, 1)


def test_given_already_pro_when_upgrade_then_invalid_transition_and_nothing_recorded() -> None:
    harness = Harness()
    account = pro_account(harness)

    with pytest.raises(InvalidPlanTransitionException):
        run(harness, account, UPGRADE_TO_PRO)

    assert harness.outbox.messages == []
    assert harness.subscriptions.by_account[account].plan.tier is PlanTier.PRO


def test_given_already_basico_when_downgrade_then_invalid_transition() -> None:
    harness = Harness()
    account = basico_account(harness)

    with pytest.raises(InvalidPlanTransitionException):
        run(harness, account, DOWNGRADE_TO_BASICO)


def test_given_no_subscription_when_upgrade_then_subscription_not_ready() -> None:
    harness = Harness()

    with pytest.raises(SubscriptionNotReadyException):
        run(harness, AccountId(uuid4()), UPGRADE_TO_PRO)


def test_given_missing_target_definition_when_upgrade_then_raises_and_records_nothing() -> None:
    harness = Harness(InMemoryPlanDefinitionRepository(BASICO_PLAN))
    account = basico_account(harness)

    with pytest.raises(PlanDefinitionNotFoundException):
        run(harness, account, UPGRADE_TO_PRO)

    assert harness.outbox.messages == []
