import logging
from datetime import UTC, datetime
from uuid import UUID, uuid4

import pytest

from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.update_plan_limits_command import UpdatePlanLimitsCommand
from plans.application.use_cases.get_account_plan_use_case import GetAccountPlanUseCase
from plans.application.use_cases.update_plan_limits_use_case import (
    UpdatePlanLimitsPorts,
    UpdatePlanLimitsUseCase,
)
from plans.domain.exceptions import (
    InvalidQuotaLimitException,
    UnknownPlanTierException,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from tests.fakes.outbox import InMemoryOutboxRepository
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    STARTED_AT,
    InMemoryPlanDefinitionRepository,
    InMemorySubscriptionRepository,
    RecordingUnitOfWork,
)

NOW = datetime(2026, 11, 17, 14, 0, tzinfo=UTC)
ADMIN_ID = AccountId(uuid4())


class Harness:
    def __init__(self, batch_size: int = 2) -> None:
        self.plans = InMemoryPlanDefinitionRepository(BASICO_PLAN, PRO_PLAN)
        self.subscriptions = InMemorySubscriptionRepository()
        self.outbox = InMemoryOutboxRepository()
        self.unit_of_work = RecordingUnitOfWork()
        self.use_case = UpdatePlanLimitsUseCase(
            UpdatePlanLimitsPorts(
                plan_definitions=self.plans,
                subscriptions=self.subscriptions,
                outbox=self.outbox,
                unit_of_work=self.unit_of_work,
            ),
            PlanStrategyRegistry.with_defaults(),
            batch_size=batch_size,
        )

    def add_subscription(self, plan: object) -> AccountId:
        account_id = AccountId(uuid4())
        target = BASICO_PLAN if plan is PlanTier.BASICO else PRO_PLAN
        self.subscriptions.add_if_absent(Subscription.provision(account_id, target, STARTED_AT))
        return account_id


def test_given_multiple_pro_accounts_when_limits_updated_then_batched_outbox_and_me_updated() -> None:
    harness = Harness(batch_size=2)
    pro_accounts = [harness.add_subscription(PlanTier.PRO) for _ in range(5)]
    basico_account = harness.add_subscription(PlanTier.BASICO)

    result = harness.use_case.execute(
        UpdatePlanLimitsCommand(
            admin_account_id=ADMIN_ID,
            raw_tier="PRO",
            max_profiles=15,
            max_active_links=80,
            occurred_at=NOW,
        )
    )

    assert (result.tier, result.max_profiles, result.max_active_links) == ("PRO", 15, 80)
    assert (result.updated_accounts, result.outbox_events_queued) == (5, 5)
    # 1 tx for tier update + 3 batch txs (2 + 2 + 1) => never 1 giant single tx over all accounts.
    assert harness.unit_of_work.entered == 4
    emitted_accounts = {AccountId(UUID(msg.aggregate_id)) for msg in harness.outbox.messages}
    assert emitted_accounts == set(pro_accounts)
    assert basico_account not in emitted_accounts

    get_plan = GetAccountPlanUseCase(
        harness.subscriptions, PlanStrategyRegistry.with_defaults(), harness.plans
    )
    view = get_plan.execute(GetAccountPlanQuery(pro_accounts[0]))
    assert (view.entitlements.max_profiles, view.entitlements.max_active_links) == (15, 80)


def test_given_unknown_tier_when_updated_then_raises_unknown_tier() -> None:
    harness = Harness()

    with pytest.raises(UnknownPlanTierException):
        harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "DIAMOND", 5, 10, NOW))


def test_given_invalid_limits_when_updated_then_raises_invalid_quota() -> None:
    harness = Harness()

    with pytest.raises(InvalidQuotaLimitException):
        harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "PRO", 0, -1, NOW))


def test_given_admin_update_when_executed_then_audit_log_records_action_without_pii(
    caplog: pytest.LogCaptureFixture,
) -> None:
    harness = Harness()
    with caplog.at_level(logging.INFO):
        harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "PRO", 12, -1, NOW))

    audit_text = " ".join(record.getMessage() for record in caplog.records)
    assert str(ADMIN_ID) in audit_text
    assert "PRO" in audit_text
    assert "@" not in audit_text
