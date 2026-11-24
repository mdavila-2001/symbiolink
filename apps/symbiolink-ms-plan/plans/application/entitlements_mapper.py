from plans.application.dto.account_plan_view import UNLIMITED_QUOTA_VALUE, EntitlementsView
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.quota_limit import QuotaLimit


def to_entitlements_view(rights: Entitlements) -> EntitlementsView:
    return EntitlementsView(
        max_profiles=_quota_value(rights.max_profiles),
        max_active_links=_quota_value(rights.max_active_links),
        premium_templates=rights.premium_templates,
        remove_branding=rights.remove_branding,
        scheduled_links=rights.scheduled_links,
        advanced_analytics=rights.advanced_analytics,
        max_custom_templates=_quota_value(rights.max_custom_templates),
    )


def _quota_value(limit: QuotaLimit) -> int:
    return UNLIMITED_QUOTA_VALUE if limit.unlimited else limit.value
