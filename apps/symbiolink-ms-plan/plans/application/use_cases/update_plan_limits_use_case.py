import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Final

from plans.application.dto.update_plan_limits_command import (
    UpdatedPlanLimitsView,
    UpdatePlanLimitsCommand,
)
from plans.application.events.entitlements_changed_message import (
    EntitlementsChange,
    build_entitlements_changed_message,
)
from plans.domain.exceptions import UnknownPlanTierException
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import PlanTierLimits
from plans.domain.models.subscription import Subscription
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.subscription_repository import (
    BATCH_START_ACCOUNT_ID,
    SubscriptionRepository,
)
from plans.domain.ports.unit_of_work import UnitOfWork
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

AUDIT_LOGGER = logging.getLogger("plans.audit")
DEFAULT_BATCH_SIZE: Final[int] = 100
FIRST_EVENT_VERSION: Final[int] = 1


@dataclass(frozen=True)
class UpdatePlanLimitsPorts:
    plan_definitions: PlanDefinitionRepository
    subscriptions: SubscriptionRepository
    outbox: OutboxRepository
    unit_of_work: UnitOfWork


@dataclass(frozen=True)
class _TierBroadcastSpec:
    plan: PlanDefinition
    rights: Entitlements
    occurred_at: datetime


class UpdatePlanLimitsUseCase:
    """Updates tier quotas atomically and queues batched outbox events for affected accounts."""

    def __init__(
        self,
        ports: UpdatePlanLimitsPorts,
        strategies: PlanStrategyRegistry,
        batch_size: int = DEFAULT_BATCH_SIZE,
    ) -> None:
        self._ports = ports
        self._strategies = strategies
        self._batch_size = batch_size

    def execute(self, command: UpdatePlanLimitsCommand) -> UpdatedPlanLimitsView:
        tier = _parse_tier(command.raw_tier)
        limits = PlanTierLimits.from_raw(command.max_profiles, command.max_active_links)
        plan = self._persist_limits(tier, limits)
        rights = limits.apply_to(self._strategies.resolve(tier).entitlements())
        _log_audit(command.admin_account_id, tier, command)
        updated = self._emit_batches(_TierBroadcastSpec(plan, rights, command.occurred_at))
        return UpdatedPlanLimitsView(
            tier=tier.value,
            name=plan.name,
            max_profiles=command.max_profiles,
            max_active_links=command.max_active_links,
            updated_accounts=updated,
            outbox_events_queued=updated,
        )

    def _persist_limits(self, tier: PlanTier, limits: PlanTierLimits) -> PlanDefinition:
        with self._ports.unit_of_work.transaction():
            return self._ports.plan_definitions.update_limits(tier, limits)

    def _emit_batches(self, spec: _TierBroadcastSpec) -> int:
        cursor = BATCH_START_ACCOUNT_ID
        total_emitted = 0
        while True:
            batch = self._ports.subscriptions.list_account_ids_by_tier(
                spec.plan.tier, cursor, self._batch_size
            )
            if not batch:
                return total_emitted
            total_emitted += self._emit_single_batch(batch, spec)
            cursor = batch[-1]

    def _emit_single_batch(
        self, account_ids: list[AccountId], spec: _TierBroadcastSpec
    ) -> int:
        emitted = 0
        with self._ports.unit_of_work.transaction():
            for account_id in account_ids:
                emitted += self._emit_for_account(account_id, spec)
        return emitted

    def _emit_for_account(self, account_id: AccountId, spec: _TierBroadcastSpec) -> int:
        match self._ports.subscriptions.find_by_account_for_update(account_id):
            case Subscription() as sub if sub.plan.tier is spec.plan.tier:
                version = self._ports.outbox.count_for_aggregate(str(account_id))
                change = EntitlementsChange(
                    account_id=account_id,
                    plan=spec.plan,
                    rights=spec.rights,
                    version=version + FIRST_EVENT_VERSION,
                    occurred_at=spec.occurred_at,
                )
                self._ports.outbox.append(build_entitlements_changed_message(change))
                return 1
            case _:
                return 0


def _parse_tier(raw_tier: str) -> PlanTier:
    normalized = raw_tier.strip().upper()
    try:
        return PlanTier(normalized)
    except ValueError as exc:
        raise UnknownPlanTierException(raw_tier) from exc


def _log_audit(admin_id: AccountId, tier: PlanTier, command: UpdatePlanLimitsCommand) -> None:
    AUDIT_LOGGER.info(
        "plan_limits_updated adminAccountId=%s tier=%s maxProfiles=%d maxActiveLinks=%d",
        admin_id,
        tier.value,
        command.max_profiles,
        command.max_active_links,
    )
