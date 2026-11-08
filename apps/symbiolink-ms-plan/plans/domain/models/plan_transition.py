from dataclasses import dataclass
from typing import Final

from plans.domain.exceptions import InvalidPlanTransitionException
from plans.domain.models.plan_tier import PlanTier


@dataclass(frozen=True)
class PlanTransition:
    """A tier change the API offers: where it may start and where it ends."""

    target: PlanTier
    allowed_from: frozenset[PlanTier]

    def ensure_allowed_from(self, current: PlanTier) -> None:
        if current not in self.allowed_from:
            raise InvalidPlanTransitionException(current, self.target)


# POST /api/v1/plans/upgrade  (UpgradeToPro in the REST catalog)
UPGRADE_TO_PRO: Final = PlanTransition(
    target=PlanTier.PRO, allowed_from=frozenset({PlanTier.BASICO})
)
# POST /api/v1/plans/downgrade  (DowngradeToBasic in the REST catalog)
DOWNGRADE_TO_BASICO: Final = PlanTransition(
    target=PlanTier.BASICO, allowed_from=frozenset({PlanTier.PRO, PlanTier.ENTERPRISE})
)
