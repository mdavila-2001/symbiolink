import pytest

from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.strategies.basic_plan_strategy import BasicPlanStrategy
from plans.domain.strategies.enterprise_plan_strategy import EnterprisePlanStrategy
from plans.domain.strategies.plan_entitlement_strategy import PlanEntitlementStrategy
from plans.domain.strategies.pro_plan_strategy import ProPlanStrategy

EXPECTED = [
    (
        BasicPlanStrategy(),
        PlanTier.BASICO,
        Entitlements(QuotaLimit.of(1), QuotaLimit.of(5), False, False, False, False),
    ),
    (
        ProPlanStrategy(),
        PlanTier.PRO,
        Entitlements(QuotaLimit.of(10), QuotaLimit.unlimited_quota(), True, True, True, True),
    ),
    (
        EnterprisePlanStrategy(),
        PlanTier.ENTERPRISE,
        Entitlements(QuotaLimit.of(20), QuotaLimit.unlimited_quota(), True, True, True, True),
    ),
]


@pytest.mark.parametrize(("strategy", "tier", "entitlements"), EXPECTED)
def test_given_strategy_when_entitlements_then_match_the_tier_contract(
    strategy: PlanEntitlementStrategy, tier: PlanTier, entitlements: Entitlements
) -> None:
    assert strategy.tier is tier
    assert strategy.entitlements() == entitlements
