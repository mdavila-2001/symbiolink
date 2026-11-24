from plans.application.use_cases.list_plan_definitions_use_case import ListPlanDefinitionsUseCase
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import PlanTierLimits
from plans.domain.models.quota_limit import QuotaLimit
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from tests.fakes.repositories import (
    BASICO_PLAN,
    PRO_PLAN,
    ULTRA_PLAN,
    InMemoryPlanDefinitionRepository,
)
from uuid import uuid4
from plans.domain.models.identifiers import AccountId


def test_given_tiers_with_custom_limits_when_list_then_returns_sorted_catalog() -> None:
    repo = InMemoryPlanDefinitionRepository(ULTRA_PLAN, BASICO_PLAN, PRO_PLAN)
    repo.update_limits(
        PlanTier.PRO,
        PlanTierLimits(max_profiles=QuotaLimit.of(12), max_active_links=QuotaLimit.of(50)),
        AccountId(uuid4()),
    )

    items = ListPlanDefinitionsUseCase(repo, PlanStrategyRegistry.with_defaults()).execute()

    assert [item.tier for item in items] == ["BASICO", "PRO", "ULTRA"]
    assert items[0].max_profiles == 1
    assert items[0].max_active_links == 5
    assert items[0].max_custom_templates == 0
    assert items[1].max_profiles == 12
    assert items[1].max_active_links == 50
    assert items[1].max_custom_templates == 1
    assert items[1].entitlements.advanced_analytics is True
    assert items[2].max_active_links == -1
    assert items[2].max_custom_templates == 5
