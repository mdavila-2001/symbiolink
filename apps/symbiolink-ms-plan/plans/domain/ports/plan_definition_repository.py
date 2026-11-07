from abc import ABC, abstractmethod

from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier


class PlanDefinitionRepository(ABC):
    @abstractmethod
    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        """Raise PlanDefinitionNotFoundException when the tier has no row."""
