from datetime import datetime

from plans.application.dto.account_plan_view import (
    OPEN_ENDED_PERIOD_END,
    UNLIMITED_QUOTA_VALUE,
    AccountPlanView,
    EntitlementsView,
)
from plans.application.dto.get_account_plan_query import GetAccountPlanQuery
from plans.domain.exceptions import SubscriptionNotReadyException
from plans.domain.models.billing_period import BillingPeriod
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.models.subscription import MissingSubscription, Subscription
from plans.domain.ports.subscription_repository import SubscriptionRepository
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry

UTC_OFFSET_SUFFIX = "+00:00"
UTC_DESIGNATOR = "Z"


class GetAccountPlanUseCase:
    """Read model of the caller's plan; rights come from the tier's strategy."""

    def __init__(self, subscriptions: SubscriptionRepository, strategies: PlanStrategyRegistry) -> None:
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
            current_period_start=_utc_iso(subscription.period.start),
            current_period_end=_period_end(subscription.period),
            entitlements=_entitlements_view(rights),
        )


def _entitlements_view(rights: Entitlements) -> EntitlementsView:
    return EntitlementsView(
        max_profiles=_quota_value(rights.max_profiles),
        max_active_links=_quota_value(rights.max_active_links),
        premium_templates=rights.premium_templates,
        remove_branding=rights.remove_branding,
        scheduled_links=rights.scheduled_links,
        advanced_analytics=rights.advanced_analytics,
    )


def _quota_value(limit: QuotaLimit) -> int:
    return UNLIMITED_QUOTA_VALUE if limit.unlimited else limit.value


def _period_end(period: BillingPeriod) -> str:
    return OPEN_ENDED_PERIOD_END if period.is_open_ended else _utc_iso(period.end)


def _utc_iso(moment: datetime) -> str:
    return moment.isoformat().replace(UTC_OFFSET_SUFFIX, UTC_DESIGNATOR)
