from plans.application.dto.account_plan_view import (
    NO_PAST_DUE_SINCE,
    OPEN_ENDED_PERIOD_END,
    AccountPlanView,
)
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.application.entitlements_mapper import to_entitlements_view
from plans.application.time_format import to_utc_iso
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.plan_definition_repository import (
    PlanDefinitionRepository,
    StrategyDefaultPlanDefinitionRepository,
)
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

DEFAULT_LIMITS_REPOSITORY = StrategyDefaultPlanDefinitionRepository()


class GetAccountPlanUseCase:
    """Read model of the caller's plan; merges strategy flags with persisted tier limits."""

    def __init__(
        self,
        subscriptions: SubscriptionRepository,
        strategies: PlanStrategyRegistry,
        plan_definitions: PlanDefinitionRepository = DEFAULT_LIMITS_REPOSITORY,
    ) -> None:
        self._subscriptions = subscriptions
        self._strategies = strategies
        self._plan_definitions = plan_definitions

    def execute(self, query: GetAccountPlanQuery) -> AccountPlanView:
        match self._subscriptions.find_by_account(query.account_id):
            case MissingSubscription(account_id=account_id):
                raise SubscriptionNotReadyException(account_id)
            case Subscription() as subscription:
                return self._to_view(subscription)

    def _to_view(self, subscription: Subscription) -> AccountPlanView:
        plan = subscription.plan
        rights = resolve_effective_entitlements(
            plan.tier, self._strategies, self._plan_definitions
        )
        return AccountPlanView(
            subscription_id=str(subscription.id),
            account_id=str(subscription.account_id),
            tier=plan.tier.value,
            name=plan.name,
            status=subscription.status.value,
            price=float(plan.price),
            currency=plan.currency,
            current_period_start=to_utc_iso(subscription.period.start),
            current_period_end=_period_end(subscription.period),
            entitlements=to_entitlements_view(rights),
            cancel_at_period_end=subscription.cancel_at_period_end,
            past_due_since=_past_due_since(subscription),
        )


def _period_end(period: BillingPeriod) -> str:
    return OPEN_ENDED_PERIOD_END if period.is_open_ended else to_utc_iso(period.end)


def _past_due_since(subscription: Subscription) -> str:
    return (
        to_utc_iso(subscription.past_due_since)
        if subscription.has_past_due_since
        else NO_PAST_DUE_SINCE
    )
