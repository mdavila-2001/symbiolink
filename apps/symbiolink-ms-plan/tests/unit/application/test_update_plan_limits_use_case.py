import logging
from datetime import UTC, datetime
from typing import cast
from uuid import UUID, uuid4

import pytest

from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.dto.update_plan_limits_command import UpdatePlanLimitsCommand
from plans.application.use_cases.broadcast_tier_limits_use_case import (
    BroadcastLimitsPorts,
    BroadcastTierLimitsUseCase,
)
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
from plans.domain.models.plan_tier_limits import PlanTierLimits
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
        self.broadcast = BroadcastTierLimitsUseCase(
            BroadcastLimitsPorts(
                plan_definitions=self.plans,
                subscriptions=self.subscriptions,
                outbox=self.outbox,
                unit_of_work=self.unit_of_work,
            ),
            PlanStrategyRegistry.with_defaults(),
            batch_size=batch_size,
        )
        self.use_case = UpdatePlanLimitsUseCase(
            UpdatePlanLimitsPorts(
                plan_definitions=self.plans,
                unit_of_work=self.unit_of_work,
                broadcast=self.broadcast,
            )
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


def _patch_pro(harness: Harness, max_profiles: int, max_links: int = 80) -> None:
    harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "PRO", max_profiles, max_links, NOW))


def test_given_identical_limits_when_patched_twice_then_the_second_change_emits_nothing() -> None:
    harness = Harness(batch_size=2)
    for _ in range(3):
        harness.add_subscription(PlanTier.PRO)
    _patch_pro(harness, 15)
    events_after_first = len(harness.outbox.messages)

    _patch_pro(harness, 15)

    assert events_after_first == 3 and len(harness.outbox.messages) == 3
    assert [entry[1] for entry in harness.plans.audit] == [1]


def test_given_two_limit_changes_before_any_broadcast_then_only_the_latest_rights_are_published() -> None:
    harness = Harness(batch_size=2)
    accounts = [harness.add_subscription(PlanTier.PRO) for _ in range(3)]
    harness.plans.update_limits(PlanTier.PRO, PlanTierLimits.from_raw(20, 90), ADMIN_ID)
    harness.plans.update_limits(PlanTier.PRO, PlanTierLimits.from_raw(5, 10), ADMIN_ID)

    emitted = harness.broadcast.execute(PlanTier.PRO, NOW)

    assert emitted == 3
    payloads = [cast(dict[str, int], message.payload["payload"]) for message in harness.outbox.messages]
    assert {(item["maxProfiles"], item["maxActiveLinks"]) for item in payloads} == {(5, 10)}
    assert {AccountId(UUID(m.aggregate_id)) for m in harness.outbox.messages} == set(accounts)


class FailsOnSecondBatch(InMemorySubscriptionRepository):
    """Simulates the process dying after the first batch committed."""

    def __init__(self) -> None:
        super().__init__()
        self.listings = 0

    def list_pending_limits_broadcast(
        self, tier: PlanTier, revision: int, limit: int = 100
    ) -> list[AccountId]:
        self.listings += 1
        if self.listings == 2:
            raise RuntimeError("process died")
        return super().list_pending_limits_broadcast(tier, revision, limit)


def test_given_a_crash_mid_broadcast_when_resumed_then_pending_accounts_get_exactly_one_event() -> None:
    harness = Harness(batch_size=2)
    harness.subscriptions = FailsOnSecondBatch()
    harness.broadcast = BroadcastTierLimitsUseCase(
        BroadcastLimitsPorts(harness.plans, harness.subscriptions, harness.outbox, harness.unit_of_work),
        PlanStrategyRegistry.with_defaults(),
        batch_size=2,
    )
    harness.use_case = UpdatePlanLimitsUseCase(
        UpdatePlanLimitsPorts(harness.plans, harness.unit_of_work, harness.broadcast)
    )
    accounts = [harness.add_subscription(PlanTier.PRO) for _ in range(5)]

    with pytest.raises(RuntimeError):
        _patch_pro(harness, 15)
    assert len(harness.outbox.messages) == 2  # first batch committed, the rest is still pending

    resumed = harness.broadcast.resume_pending(NOW)

    assert resumed == 3
    emitted = [AccountId(UUID(message.aggregate_id)) for message in harness.outbox.messages]
    assert sorted(emitted) == sorted(accounts)  # every account once, none duplicated
    assert harness.broadcast.resume_pending(NOW) == 0


def test_given_limits_above_the_integer_column_when_updated_then_it_is_a_validation_error() -> None:
    harness = Harness()

    with pytest.raises(InvalidQuotaLimitException):
        harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "PRO", 2_147_483_648, 10, NOW))
    with pytest.raises(InvalidQuotaLimitException):
        harness.use_case.execute(UpdatePlanLimitsCommand(ADMIN_ID, "PRO", 5, 2_147_483_648, NOW))


def test_given_max_custom_templates_in_command_when_updated_then_broadcast_includes_it() -> None:
    harness = Harness(batch_size=2)
    harness.add_subscription(PlanTier.PRO)

    result = harness.use_case.execute(
        UpdatePlanLimitsCommand(ADMIN_ID, "PRO", 10, -1, NOW, max_custom_templates=3)
    )

    assert result.max_custom_templates == 3
    payload = cast(dict[str, object], harness.outbox.messages[0].payload["payload"])
    assert payload["maxCustomTemplates"] == 3
