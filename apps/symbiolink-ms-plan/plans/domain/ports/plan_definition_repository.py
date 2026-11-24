from abc import ABC, abstractmethod

from plans.domain.exceptions import PlanDefinitionNotFoundException
from plans.domain.models.identifiers import AccountId
from plans.domain.models.limits_change import LimitsChange
from plans.domain.models.plan_definition import PlanDefinition
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_tier_limits import (
    DEFAULT_TIER_LIMITS,
    PlanTierLimits,
    TierLimitsResult,
)


class PlanDefinitionRepository(ABC):
    @abstractmethod
    def list_all(self) -> tuple[PlanDefinition, ...]:
        """Return every persisted plan definition ordered by monthly price ascending."""

    @abstractmethod
    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        """Raise PlanDefinitionNotFoundException when the tier has no row."""

    @abstractmethod
    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        """Return persisted tier quota overrides or DEFAULT_TIER_LIMITS."""

    @abstractmethod
    def update_limits(
        self, tier: PlanTier, limits: PlanTierLimits, admin_account_id: AccountId
    ) -> LimitsChange:
        """Persist new quota boundaries and, only when they differ, bump the plan's limits revision
        and record who changed what. The caller provides the surrounding transaction."""

    @abstractmethod
    def get_limits_revision(self, tier: PlanTier) -> int:
        """Current limits revision of the tier (0 until an admin changes its limits)."""


class StrategyDefaultPlanDefinitionRepository(PlanDefinitionRepository):
    """Special Case reader when no persisted plan definition store is supplied."""

    def list_all(self) -> tuple[PlanDefinition, ...]:
        return ()

    def get_by_tier(self, tier: PlanTier) -> PlanDefinition:
        raise PlanDefinitionNotFoundException(tier)

    def get_limits(self, tier: PlanTier) -> TierLimitsResult:
        return DEFAULT_TIER_LIMITS

    def update_limits(
        self, tier: PlanTier, limits: PlanTierLimits, admin_account_id: AccountId
    ) -> LimitsChange:
        raise PlanDefinitionNotFoundException(tier)

    def get_limits_revision(self, tier: PlanTier) -> int:
        return 0
