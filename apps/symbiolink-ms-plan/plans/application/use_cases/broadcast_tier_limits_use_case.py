from dataclasses import dataclass
from datetime import datetime
from typing import Final

from plans.application.events.entitlements_changed_message import (
    EntitlementsChange,
    build_entitlements_changed_message,
)
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.identifiers import AccountId
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.subscription import Subscription
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

DEFAULT_BATCH_SIZE: Final[int] = 100
FIRST_EVENT_VERSION: Final[int] = 1


@dataclass(frozen=True)
class BroadcastLimitsPorts:
    plan_definitions: PlanDefinitionRepository
    subscriptions: SubscriptionRepository
    outbox: OutboxRepository
    unit_of_work: UnitOfWork


@dataclass(frozen=True)
class _BatchContext:
    plan: PlanDefinition
    rights: Entitlements
    revision: int
    occurred_at: datetime


@dataclass(frozen=True)
class _BatchResult:
    pending: int
    emitted: int


class BroadcastTierLimitsUseCase:
    """Publishes `plan.entitlements.changed` to every account of a tier whose broadcast revision is
    older than the plan's limits revision.

    Each batch is ONE transaction that reads the *current* limits, emits the events and records the
    revision per account. So a crash only leaves accounts pending (any later pass resumes them), two
    overlapping changes can never publish stale rights, and no transaction spans the whole tier.
    """

    def __init__(
        self,
        ports: BroadcastLimitsPorts,
        strategies: PlanStrategyRegistry,
        batch_size: int = DEFAULT_BATCH_SIZE,
    ) -> None:
        self._ports = ports
        self._strategies = strategies
        self._batch_size = batch_size

    def execute(self, tier: PlanTier, occurred_at: datetime) -> int:
        total_emitted = 0
        while True:
            batch = self._broadcast_batch(tier, occurred_at)
            total_emitted += batch.emitted
            if batch.pending < self._batch_size:
                return total_emitted

    def resume_pending(self, occurred_at: datetime) -> int:
        return sum(self.execute(tier, occurred_at) for tier in PlanTier)

    def _broadcast_batch(self, tier: PlanTier, occurred_at: datetime) -> _BatchResult:
        ports = self._ports
        with ports.unit_of_work.transaction():
            revision = ports.plan_definitions.get_limits_revision(tier)
            pending = ports.subscriptions.list_pending_limits_broadcast(
                tier, revision, self._batch_size
            )
            if not pending:
                return _BatchResult(0, 0)
            context = _BatchContext(
                plan=ports.plan_definitions.get_by_tier(tier),
                rights=resolve_effective_entitlements(tier, self._strategies, ports.plan_definitions),
                revision=revision,
                occurred_at=occurred_at,
            )
            emitted = sum(self._emit_for_account(account_id, context) for account_id in pending)
        return _BatchResult(len(pending), emitted)

    def _emit_for_account(self, account_id: AccountId, context: _BatchContext) -> int:
        subscriptions = self._ports.subscriptions
        match subscriptions.find_by_account_for_update(account_id):
            case Subscription() as sub if sub.plan.tier is context.plan.tier:
                if not subscriptions.claim_limits_broadcast(account_id, context.revision):
                    return 0
                version = self._ports.outbox.count_for_aggregate(str(account_id))
                change = EntitlementsChange(
                    account_id=account_id,
                    plan=context.plan,
                    rights=context.rights,
                    version=version + FIRST_EVENT_VERSION,
                    occurred_at=context.occurred_at,
                )
                self._ports.outbox.append(build_entitlements_changed_message(change))
                return 1
            case _:
                return 0
