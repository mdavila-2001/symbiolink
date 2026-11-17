from plans.application.dto.account_plan_view import (
    OPEN_ENDED_PERIOD_END,
    AccountPlanView,
    EntitlementsView,
)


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
        "premiumTemplates": rights.premium_templates,
        "removeBranding": rights.remove_branding,
        "scheduledLinks": rights.scheduled_links,
        "advancedAnalytics": rights.advanced_analytics,
    }


def _nullable_timestamp(value: str) -> str | None:
    """The only None in the service: JSON null for an open-ended billing period."""
    return None if value == OPEN_ENDED_PERIOD_END else value
