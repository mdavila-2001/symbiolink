import logging
from dataclasses import dataclass
from typing import Final

from plans.application.dto.change_plan_command import ChangePlanCommand
from plans.application.events.entitlements_changed_message import (
    EntitlementsChange,
    build_entitlements_changed_message,
)
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.outbox_repository import OutboxRepository
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.ports.unit_of_work import UnitOfWork
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

LOGGER = logging.getLogger(__name__)
FIRST_EVENT_VERSION: Final[int] = 1
DEFAULT_STRATEGIES: Final = PlanStrategyRegistry.with_defaults()


@dataclass(frozen=True)
class ChangePlanPorts:
    subscriptions: SubscriptionRepository
    plan_definitions: PlanDefinitionRepository
    outbox: OutboxRepository
    unit_of_work: UnitOfWork


class ChangePlanUseCase:
    """Moves an account to another plan and records the event in the same transaction.

    The subscription row stays locked until commit, so two concurrent changes of one
    account are serialized and each gets its own, increasing event version.
    """

    def __init__(
        self, ports: ChangePlanPorts, strategies: PlanStrategyRegistry = DEFAULT_STRATEGIES
    ) -> None:
        self._ports = ports
        self._strategies = strategies

    def execute(self, command: ChangePlanCommand) -> None:
        with self._ports.unit_of_work.transaction():
            match self._ports.subscriptions.find_by_account_for_update(command.account_id):
                case MissingSubscription(account_id=account_id):
                    raise SubscriptionNotReadyException(account_id)
                case Subscription() as subscription:
                    self._change(subscription, command)

    def _change(self, subscription: Subscription, command: ChangePlanCommand) -> None:
        command.transition.ensure_allowed_from(subscription.plan.tier)
        plan = self._ports.plan_definitions.get_by_tier(command.transition.target)
        self._ports.subscriptions.replace_plan(
            subscription.change_plan(plan, command.occurred_at)
        )
        self._record_event(subscription, plan, command)
        LOGGER.info("Account %s moved to %s", subscription.account_id, plan.tier)

    def _record_event(
        self, subscription: Subscription, plan: PlanDefinition, command: ChangePlanCommand
    ) -> None:
        recorded = self._ports.outbox.count_for_aggregate(str(subscription.account_id))
        change = EntitlementsChange(
            account_id=subscription.account_id,
            plan=plan,
            rights=resolve_effective_entitlements(
                plan.tier, self._strategies, self._ports.plan_definitions
            ),
            version=recorded + FIRST_EVENT_VERSION,
            occurred_at=command.occurred_at,
        )
        self._ports.outbox.append(build_entitlements_changed_message(change))
