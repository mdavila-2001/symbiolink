from abc import ABC, abstractmethod

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import (
    DEFAULT_TIER_LIMITS,
    PlanTierLimits,
    TierLimitsResult,
)


class PlanDefinitionRepository(ABC):
    @abstractmethod
    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        """Raise PlanDefinitionNotFoundException when the tier has no row."""

    @abstractmethod
    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        """Return persisted tier quota overrides or DEFAULT_TIER_LIMITS."""

    @abstractmethod
    def update_limits(self, tier: PlanTier, limits: PlanTierLimits) -> PlanDefinition:
        """Persist updated tier quota boundaries and return the plan definition."""


class StrategyDefaultPlanDefinitionRepository(PlanDefinitionRepository):
    """Special Case reader when no persisted plan definition store is supplied."""

    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        raise PlanDefinitionNotFoundException(tier)

    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        return DEFAULT_TIER_LIMITS

    def update_limits(self, tier: PlanTier, limits: PlanTierLimits) -> PlanDefinition:
        raise PlanDefinitionNotFoundException(tier)
