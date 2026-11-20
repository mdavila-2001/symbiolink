from plans.application.dto.account_plan_view import (
    NO_PAST_DUE_SINCE,
    OPEN_ENDED_PERIOD_END,
    AccountPlanView,
)
from plans.application.entitlements_mapper import to_entitlements_view
from plans.application.time_format import to_utc_iso
from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.subscription import Subscription
from plans.domain.ports.plan_definition_repository import PlanDefinitionRepository
from plans.domain.strategies.entitlements_resolver import resolve_effective_entitlements
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry


def to_account_plan_view(
    subscription: Subscription,
    strategies: PlanStrategyRegistry,
    plan_definitions: PlanDefinitionRepository,
) -> AccountPlanView:
    plan = subscription.plan
    rights = resolve_effective_entitlements(plan.tier, strategies, plan_definitions)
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
