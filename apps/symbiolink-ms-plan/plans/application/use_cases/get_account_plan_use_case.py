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
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry


class GetAccountPlanUseCase:
    """Read model of the caller's plan; rights come from the tier's strategy."""

    def __init__(
        self, subscriptions: SubscriptionRepository, strategies: PlanStrategyRegistry
    ) -> None:
        self._subscriptions = subscriptions
        self._strategies = strategies

    def execute(self, query: GetAccountPlanQuery) -> AccountPlanView:
        match self._subscriptions.find_by_account(query.account_id):
            case MissingSubscription(account_id=account_id):
                raise SubscriptionNotReadyException(account_id)
            case Subscription() as subscription:
                return self._to_view(subscription)

    def _to_view(self, subscription: Subscription) -> AccountPlanView:
        plan = subscription.plan
        rights = self._strategies.resolve(plan.tier).entitlements()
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
