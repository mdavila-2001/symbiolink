from typing import Final

from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.strategies.plan_entitlement_strategy import PlanEntitlementStrategy

PRO_MAX_PROFILES: Final[int] = 10
PRO_MAX_CUSTOM_TEMPLATES: Final[int] = 1


class ProPlanStrategy(PlanEntitlementStrategy):
    @property
    def tier(self) -> PlanTier:
        return PlanTier.PRO

    def entitlements(self) -> Entitlements:
        return Entitlements(
            max_profiles=QuotaLimit.of(PRO_MAX_PROFILES),
            max_active_links=QuotaLimit.unlimited_quota(),
            premium_templates=True,
            remove_branding=True,
            scheduled_links=True,
            advanced_analytics=True,
            max_custom_templates=QuotaLimit.of(PRO_MAX_CUSTOM_TEMPLATES),
        )
