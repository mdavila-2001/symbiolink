from plans.application.dto.account_plan_view import (
    OPEN_ENDED_PERIOD_END,
    AccountPlanView,
    EntitlementsView,
)
from plans.application.dto.account_plan_summary_view import AccountPlanSummaryView
from plans.application.dto.plan_catalog_item_view import PlanCatalogItemView
from plans.application.dto.update_plan_limits_command import UpdatedPlanLimitsView


def serialize_account_plan(view: AccountPlanView) -> dict[str, object]:
    return {
        "subscriptionId": view.subscription_id,
        "accountId": view.account_id,
        "tier": view.tier,
        "name": view.name,
        "status": view.status,
        "price": view.price,
        "currency": view.currency,
        "currentPeriodStart": view.current_period_start,
        "currentPeriodEnd": _nullable_timestamp(view.current_period_end),
        "cancelAtPeriodEnd": view.cancel_at_period_end,
        "pastDueSince": _nullable_timestamp(view.past_due_since),
        "entitlements": _serialize_entitlements(view.entitlements),
    }


def _serialize_entitlements(rights: EntitlementsView) -> dict[str, object]:
    return {
        "maxProfiles": rights.max_profiles,
        "maxActiveLinks": rights.max_active_links,
        "maxCustomTemplates": rights.max_custom_templates,
        "premiumTemplates": rights.premium_templates,
        "removeBranding": rights.remove_branding,
        "scheduledLinks": rights.scheduled_links,
        "advancedAnalytics": rights.advanced_analytics,
    }


def serialize_updated_plan_limits(view: UpdatedPlanLimitsView) -> dict[str, object]:
    return {
        "tier": view.tier,
        "name": view.name,
        "maxProfiles": view.max_profiles,
        "maxActiveLinks": view.max_active_links,
        "maxCustomTemplates": view.max_custom_templates,
        "updatedAccounts": view.updated_accounts,
        "outboxEventsQueued": view.outbox_events_queued,
    }


def serialize_plan_catalog(items: tuple[PlanCatalogItemView, ...]) -> dict[str, object]:
    return {"items": [_serialize_catalog_item(item) for item in items]}


def _serialize_catalog_item(item: PlanCatalogItemView) -> dict[str, object]:
    return {
        "tier": item.tier,
        "name": item.name,
        "priceMonthlyUsd": item.price_monthly_usd,
        "currency": item.currency,
        "maxProfiles": item.max_profiles,
        "maxActiveLinks": item.max_active_links,
        "maxCustomTemplates": item.max_custom_templates,
        "entitlements": _serialize_entitlements(item.entitlements),
    }


def _nullable_timestamp(value: str) -> str | None:
    """The only None in the service: JSON null for an open-ended billing period."""
    return None if value == OPEN_ENDED_PERIOD_END else value


def serialize_account_plan_summaries(views: list[AccountPlanSummaryView]) -> dict[str, object]:
    return {
        "items": [
            {"accountId": view.account_id, "tier": view.tier, "status": view.status}
            for view in views
        ]
    }
