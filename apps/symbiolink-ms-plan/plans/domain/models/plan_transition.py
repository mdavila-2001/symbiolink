from collections.abc import Mapping
from dataclasses import dataclass
from typing import Final

from plans.domain.exceptions import InvalidPlanTransitionException, UnsupportedPlanTierException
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
# Not a REST endpoint: only a confirmed ENTERPRISE payment (payment.succeeded) moves an account here.
UPGRADE_TO_ENTERPRISE: Final = PlanTransition(
    target=PlanTier.ENTERPRISE, allowed_from=frozenset({PlanTier.BASICO, PlanTier.PRO})
)
PAID_TRANSITIONS: Final[Mapping[PlanTier, PlanTransition]] = {
    PlanTier.PRO: UPGRADE_TO_PRO,
    PlanTier.ENTERPRISE: UPGRADE_TO_ENTERPRISE,
}


def transition_to_paid(tier: PlanTier) -> PlanTransition:
    """The transition a successful payment of `tier` triggers; BASICO is free, so it is never paid."""
    try:
        return PAID_TRANSITIONS[tier]
    except KeyError as exc:
        raise UnsupportedPlanTierException(tier) from exc
