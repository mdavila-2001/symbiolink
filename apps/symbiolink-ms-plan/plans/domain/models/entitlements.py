from dataclasses import dataclass

from plans.domain.models.quota_limit import QuotaLimit


@dataclass(frozen=True)
class Entitlements:
    max_profiles: QuotaLimit
    max_active_links: QuotaLimit
    premium_templates: bool
    remove_branding: bool
    scheduled_links: bool
    advanced_analytics: bool
    max_custom_templates: QuotaLimit = QuotaLimit.of(0)
