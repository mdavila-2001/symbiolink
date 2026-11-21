from dataclasses import dataclass

from plans.application.dto.account_plan_view import EntitlementsView


@dataclass(frozen=True)
class PlanCatalogItemView:
    tier: str
    name: str
    price_monthly_usd: float
    currency: str
    max_profiles: int
    max_active_links: int
    entitlements: EntitlementsView
    max_custom_templates: int = 0
