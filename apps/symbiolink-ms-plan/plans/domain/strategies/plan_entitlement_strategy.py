from abc import ABC, abstractmethod

from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier import PlanTier


class PlanEntitlementStrategy(ABC):
    """Owns the rights a plan tier grants; the plan_features seed must agree with it."""

    @property
    @abstractmethod
    def tier(self) -> PlanTier: ...

    @abstractmethod
    def entitlements(self) -> Entitlements: ...
