from typing import Final

from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.strategies.plan_entitlement_strategy import PlanEntitlementStrategy

BASIC_MAX_PROFILES: Final[int] = 1
BASIC_MAX_ACTIVE_LINKS: Final[int] = 5
BASIC_MAX_CUSTOM_TEMPLATES: Final[int] = 0


class BasicPlanStrategy(PlanEntitlementStrategy):
    @property
    def tier(self) -> PlanTier:
        return PlanTier.BASICO

    def entitlements(self) -> Entitlements:
        return Entitlements(
            max_profiles=QuotaLimit.of(BASIC_MAX_PROFILES),
            max_active_links=QuotaLimit.of(BASIC_MAX_ACTIVE_LINKS),
            premium_templates=False,
            remove_branding=False,
            scheduled_links=False,
            advanced_analytics=False,
            max_custom_templates=QuotaLimit.of(BASIC_MAX_CUSTOM_TEMPLATES),
        )
