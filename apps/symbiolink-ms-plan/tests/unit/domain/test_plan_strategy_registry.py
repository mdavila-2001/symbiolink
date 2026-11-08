import pytest

from plans.domain.exceptions import (
    DuplicatePlanStrategyException,
    IncompletePlanStrategyRegistryException,
)
from plans.domain.models.plan_tier import PlanTier
from plans.domain.strategies.basic_plan_strategy import BasicPlanStrategy
from plans.domain.strategies.plan_strategy_registry import PlanStrategyRegistry
from plans.domain.strategies.pro_plan_strategy import ProPlanStrategy


@pytest.mark.parametrize("tier", list(PlanTier))
def test_given_default_registry_when_resolve_then_strategy_for_that_tier(tier: PlanTier) -> None:
    registry = PlanStrategyRegistry.with_defaults()

    assert registry.resolve(tier).tier is tier


def test_given_registry_missing_a_tier_when_built_then_raises_incomplete() -> None:
    with pytest.raises(IncompletePlanStrategyRegistryException):
        PlanStrategyRegistry.of([BasicPlanStrategy(), ProPlanStrategy()])


def test_given_duplicate_tier_when_built_then_raises_duplicate() -> None:
    with pytest.raises(DuplicatePlanStrategyException):
        PlanStrategyRegistry.of([BasicPlanStrategy(), BasicPlanStrategy()])
