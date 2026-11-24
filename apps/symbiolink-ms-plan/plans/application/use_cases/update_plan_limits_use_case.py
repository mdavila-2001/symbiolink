import logging
from dataclasses import dataclass
from typing import Final

from plans.application.dto.update_plan_limits_command import (
    UpdatedPlanLimitsView,
    UpdatePlanLimitsCommand,
)
from plans.application.entitlements_mapper import to_entitlements_view
from plans.application.use_cases.broadcast_tier_limits_use_case import BroadcastTierLimitsUseCase
from plans.domain.exceptions import UnknownPlanTierException
from plans.domain.models.limits_change import LimitsChange
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import PlanTierLimits
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.unit_of_work import UnitOfWork
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

AUDIT_LOGGER: Final[logging.Logger] = logging.getLogger("plans.audit")


@dataclass(frozen=True)
class UpdatePlanLimitsPorts:
    plan_definitions: PlanDefinitionRepository
    unit_of_work: UnitOfWork
    broadcast: BroadcastTierLimitsUseCase


class UpdatePlanLimitsUseCase:
    """Changes a tier's quotas (limits + revision + audit record in ONE transaction) and then
    broadcasts them. If the process dies mid-broadcast the change is already durable and the
    pending accounts are resumed by the maintenance worker; an identical PATCH emits nothing new."""

    def __init__(self, ports: UpdatePlanLimitsPorts) -> None:
        self._ports = ports

    def execute(self, command: UpdatePlanLimitsCommand) -> UpdatedPlanLimitsView:
        tier = _parse_tier(command.raw_tier)
        limits = PlanTierLimits.from_raw(
            command.max_profiles, command.max_active_links, command.max_custom_templates
        )
        with self._ports.unit_of_work.transaction():
            change = self._ports.plan_definitions.update_limits(
                tier, limits, command.admin_account_id
            )
        effective = to_entitlements_view(
            resolve_effective_entitlements(
                tier, PlanStrategyRegistry.with_defaults(), self._ports.plan_definitions
            )
        )
        _log_audit(command, tier, change, effective.max_custom_templates)
        queued = self._ports.broadcast.execute(tier, command.occurred_at)
        return UpdatedPlanLimitsView(
            tier=tier.value,
            name=change.plan.name,
            max_profiles=command.max_profiles,
            max_active_links=command.max_active_links,
            updated_accounts=queued,
            outbox_events_queued=queued,
            max_custom_templates=effective.max_custom_templates,
        )


def _parse_tier(raw_tier: str) -> PlanTier:
    normalized = raw_tier.strip().upper()
    try:
        return PlanTier(normalized)
    except ValueError as exc:
        raise UnknownPlanTierException(raw_tier) from exc


def _log_audit(
    command: UpdatePlanLimitsCommand,
    tier: PlanTier,
    change: LimitsChange,
    max_custom_templates: int,
) -> None:
    AUDIT_LOGGER.info(
        "plan_limits_updated adminAccountId=%s tier=%s maxProfiles=%d maxActiveLinks=%d "
        "maxCustomTemplates=%d revision=%d changed=%s",
        command.admin_account_id,
        tier.value,
        command.max_profiles,
        command.max_active_links,
        max_custom_templates,
        change.revision,
        change.changed,
    )
