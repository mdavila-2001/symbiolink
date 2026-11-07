from dataclasses import dataclass
from decimal import Decimal

from plans.domain.models.identifiers import PlanDefinitionId
from plans.domain.models.plan_tier import PlanTier


@dataclass(frozen=True)
class PlanDefinition:
    id: PlanDefinitionId
    tier: PlanTier
    name: str
    price: Decimal
    currency: str
