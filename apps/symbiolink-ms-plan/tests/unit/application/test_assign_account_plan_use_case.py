from datetime import UTC, datetime
from uuid import uuid4

import pytest

from plans.application.dto.assign_account_plan_command import AssignAccountPlanCommand
from plans.application.use_cases.assign_account_plan_use_case import (
    AssignAccountPlanPorts,
    AssignAccountPlanUseCase,
)
from plans.domain.exceptions import (
    InvalidAccountIdentifierException,
    UnknownPlanTierException,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.subscription import Subscription
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    ULTRA_PLAN,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)


def _build_harness() -> tuple[
    AssignAccountPlanUseCase,
    InMemorySubscriptionRepository,
    InMemoryOutboxRepository,
]:
    subs = InMemorySubscriptionRepository()
    plans = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN, ULTRA_PLAN)
    outbox = InMemoryOutboxRepository()
    uc = AssignAccountPlanUseCase(
        AssignAccountPlanPorts(subs, plans, outbox, RecordingUnitOfWork())
    )
    return uc, subs, outbox


def test_given_existing_basico_account_when_admin_assigns_pro_then_upgraded_and_outbox_emitted() -> None:
    uc, subs, outbox = _build_harness()
    target = AccountId(uuid4())
    subs.add_if_absent(Subscription.provision(target, BASICO_PLAN, STARTED_AT))

    view = uc.execute(
        AssignAccountPlanCommand(
            admin_account_id=AccountId(uuid4()),
            raw_target_account_id=str(target),
            raw_tier="pro",
            occurred_at=datetime(2026, 11, 19, 12, 0, tzinfo=UTC),
        )
    )

    assert view.tier == "PRO"
    assert view.status == "ACTIVE"
    assert view.entitlements.advanced_analytics is True
    assert len(outbox.messages) == 1
    assert outbox.messages[0].event_type == "plan.entitlements.changed"


def test_given_missing_subscription_when_admin_assigns_ultra_then_provisions_and_emits() -> None:
    uc, subs, outbox = _build_harness()
    target = uuid4()

    view = uc.execute(
        AssignAccountPlanCommand(
            admin_account_id=AccountId(uuid4()),
            raw_target_account_id=str(target),
            raw_tier="ULTRA",
            occurred_at=datetime(2026, 11, 19, 12, 0, tzinfo=UTC),
        )
    )

    assert view.tier == "ULTRA"
    assert view.entitlements.max_custom_templates == 5
    assert isinstance(subs.find_by_account(AccountId(target)), Subscription)
    assert len(outbox.messages) == 1


def test_given_invalid_target_or_tier_when_assign_then_raises_domain_validation_error() -> None:
    uc, _, _ = _build_harness()

    with pytest.raises(InvalidAccountIdentifierException):
        uc.execute(
            AssignAccountPlanCommand(
                admin_account_id=AccountId(uuid4()),
                raw_target_account_id="not-a-uuid",
                raw_tier="PRO",
                occurred_at=STARTED_AT,
            )
        )

    with pytest.raises(UnknownPlanTierException):
        uc.execute(
            AssignAccountPlanCommand(
                admin_account_id=AccountId(uuid4()),
                raw_target_account_id=str(uuid4()),
                raw_tier="PLATINUM",
                occurred_at=STARTED_AT,
            )
        )
