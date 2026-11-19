import logging
from dataclasses import dataclass
from typing import Final
from uuid import UUID

from plans.application.account_plan_mapper import to_account_plan_view
from plans.application.dto.account_plan_view import AccountPlanView
from plans.application.dto.assign_account_plan_command import AssignAccountPlanCommand
from plans.application.events.entitlements_changed_message import (
    EntitlementsChange,
    build_entitlements_changed_message,
)
from plans.domain.exceptions import (
    InvalidAccountIdentifierException,
    UnknownPlanTierException,
)
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

AUDIT_LOGGER: Final[logging.Logger] = logging.getLogger("plans.audit")
FIRST_EVENT_VERSION: Final[int] = 1
DEFAULT_STRATEGIES: Final = PlanStrategyRegistry.with_defaults()


@dataclass(frozen=True)
class AssignAccountPlanPorts:
    subscriptions: SubscriptionRepository
    plan_definitions: PlanDefinitionRepository
    outbox: OutboxRepository
    unit_of_work: UnitOfWork


class AssignAccountPlanUseCase:
    """Allows ROLE_ADMIN to directly assign a tier to an account without checkout."""

    def __init__(
        self,
        ports: AssignAccountPlanPorts,
        strategies: PlanStrategyRegistry = DEFAULT_STRATEGIES,
    ) -> None:
        self._ports = ports
        self._strategies = strategies

    def execute(self, command: AssignAccountPlanCommand) -> AccountPlanView:
        target_account_id = _parse_account_id(command.raw_target_account_id)
        target_tier = _parse_tier(command.raw_tier)
        with self._ports.unit_of_work.transaction():
            plan = self._ports.plan_definitions.get_by_tier(target_tier)
            updated, previous_tier = self._upsert_subscription(target_account_id, plan, command)
            self._record_event(updated, plan, command)
        _log_audit(command.admin_account_id, updated, previous_tier)
        return to_account_plan_view(updated, self._strategies, self._ports.plan_definitions)

    def _upsert_subscription(
        self,
        target_account_id: AccountId,
        plan: PlanDefinition,
        command: AssignAccountPlanCommand,
    ) -> tuple[Subscription, str]:
        match self._ports.subscriptions.find_by_account_for_update(target_account_id):
            case MissingSubscription():
                created = Subscription.provision(
                    target_account_id, plan, command.occurred_at
                ).assign_by_admin(plan, command.occurred_at)
                self._ports.subscriptions.add_if_absent(created)
                return created, "NONE"
            case Subscription() as existing:
                updated = existing.assign_by_admin(plan, command.occurred_at)
                self._ports.subscriptions.replace_plan(updated)
                return updated, existing.plan.tier.value

    def _record_event(
        self,
        subscription: Subscription,
        plan: PlanDefinition,
        command: AssignAccountPlanCommand,
    ) -> None:
        recorded = self._ports.outbox.count_for_aggregate(str(subscription.account_id))
        rights = resolve_effective_entitlements(
            plan.tier, self._strategies, self._ports.plan_definitions
        )
        change = EntitlementsChange(
            account_id=subscription.account_id,
            plan=plan,
            rights=rights,
            version=recorded + FIRST_EVENT_VERSION,
            occurred_at=command.occurred_at,
        )
        self._ports.outbox.append(build_entitlements_changed_message(change))


def _parse_account_id(raw_id: str) -> AccountId:
    try:
        return AccountId(UUID(raw_id.strip()))
    except ValueError as exc:
        raise InvalidAccountIdentifierException(raw_id) from exc


def _parse_tier(raw_tier: str) -> PlanTier:
    normalized = raw_tier.strip().upper()
    try:
        return PlanTier(normalized)
    except ValueError as exc:
        raise UnknownPlanTierException(raw_tier) from exc


def _log_audit(
    admin_id: AccountId, subscription: Subscription, from_tier: str
) -> None:
    AUDIT_LOGGER.info(
        "admin_plan_assigned adminAccountId=%s targetAccountId=%s fromTier=%s toTier=%s",
        admin_id,
        subscription.account_id,
        from_tier,
        subscription.plan.tier.value,
    )
