from decimal import Decimal
from uuid import UUID

import pytest

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.infrastructure.adapters.django_plan_definition_repository import (
    DjangoPlanDefinitionRepository,
)
from plans.infrastructure.persistence.models import PlanFeatureModel

pytestmark = [pytest.mark.integration, pytest.mark.django_db]

SEEDED = [
    (PlanTier.BASICO, UUID("11111111-1111-1111-1111-111111111111"), Decimal("0.00")),
    (PlanTier.PRO, UUID("22222222-2222-2222-2222-222222222222"), Decimal("9.99")),
]
ENTERPRISE_PRICE = Decimal("29.99")


def _quota(feature: PlanFeatureModel) -> QuotaLimit:
    # NULL limit_value is the DDL's "unlimited".
    value = feature.limit_value
    return QuotaLimit.unlimited_quota() if value is None else QuotaLimit.of(value)


def seeded_entitlements(tier: PlanTier) -> Entitlements:
    features = {f.code: f for f in PlanFeatureModel.objects.filter(plan_definition__code=tier.value)}
    return Entitlements(
        max_profiles=_quota(features["MAX_PROFILES"]),
        max_active_links=_quota(features["MAX_ACTIVE_LINKS"]),
        premium_templates=features["PREMIUM_TEMPLATES"].enabled,
        remove_branding=features["REMOVE_BRANDING"].enabled,
        scheduled_links=features["SCHEDULED_LINKS"].enabled,
        advanced_analytics=features["ADVANCED_ANALYTICS"].enabled,
    )


@pytest.mark.parametrize(("tier", "plan_id", "price"), SEEDED)
def test_given_seeded_tier_when_get_by_tier_then_seed_id_and_price(
    tier: PlanTier, plan_id: UUID, price: Decimal
) -> None:
    plan = DjangoPlanDefinitionRepository().get_by_tier(tier)

    assert (plan.id, plan.price, plan.currency) == (plan_id, price, "USD")


@pytest.mark.parametrize(("tier", "plan_id", "price"), SEEDED)
def test_given_seeded_features_when_compared_with_the_strategy_then_they_agree(
    tier: PlanTier, plan_id: UUID, price: Decimal
) -> None:
    strategy = PlanStrategyRegistry.with_defaults().resolve(tier)

    assert seeded_entitlements(tier) == strategy.entitlements()


def test_given_enterprise_when_seeded_then_it_matches_the_strategy_else_it_is_absent() -> None:
    # The ENTERPRISE seed lands with another branch; both worlds must be coherent.
    try:
        plan = DjangoPlanDefinitionRepository().get_by_tier(PlanTier.ENTERPRISE)
    except PlanDefinitionNotFoundException:
        return
    strategy = PlanStrategyRegistry.with_defaults().resolve(PlanTier.ENTERPRISE)
    assert plan.price == ENTERPRISE_PRICE
    assert seeded_entitlements(PlanTier.ENTERPRISE) == strategy.entitlements()
