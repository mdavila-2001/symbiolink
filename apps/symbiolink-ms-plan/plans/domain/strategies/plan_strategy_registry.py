from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from plans.domain.exceptions import (
    DuplicatePlanStrategyException,
    IncompletePlanStrategyRegistryException,
    UnsupportedPlanTierException,
)
from plans.domain.models.plan_tier import PlanTier
from plans.domain.strategies.basic_plan_strategy import BasicPlanStrategy
from plans.domain.strategies.enterprise_plan_strategy import EnterprisePlanStrategy
from plans.domain.strategies.plan_entitlement_strategy import PlanEntitlementStrategy
from plans.domain.strategies.pro_plan_strategy import ProPlanStrategy


@dataclass(frozen=True)
class PlanStrategyRegistry:
    """Resolves a strategy by tier with a lookup, never an if/elif over tiers."""

    strategies: Mapping[PlanTier, PlanEntitlementStrategy]

    @classmethod
    def of(cls, strategies: Sequence[PlanEntitlementStrategy]) -> PlanStrategyRegistry:
        by_tier: dict[PlanTier, PlanEntitlementStrategy] = {}
        for strategy in strategies:
            if strategy.tier in by_tier:
                raise DuplicatePlanStrategyException(strategy.tier)
            by_tier[strategy.tier] = strategy
        missing = frozenset(PlanTier) - by_tier.keys()
        if missing:
            raise IncompletePlanStrategyRegistryException(missing)
        return cls(strategies=by_tier)

    @classmethod
    def with_defaults(cls) -> PlanStrategyRegistry:
        return cls.of([BasicPlanStrategy(), ProPlanStrategy(), EnterprisePlanStrategy()])

    def resolve(self, tier: PlanTier) -> PlanEntitlementStrategy:
        try:
            return self.strategies[tier]
        except KeyError as exc:
            raise UnsupportedPlanTierException(tier) from exc
