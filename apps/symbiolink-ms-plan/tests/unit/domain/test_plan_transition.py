import pytest

from plans.domain.exceptions import InvalidPlanTransitionException
from plans.domain.models.plan_tier import PlanTier
from plans.domain.models.plan_transition import DOWNGRADE_TO_BASICO, UPGRADE_TO_PRO


def test_given_upgrade_when_it_targets_pro_then_only_basico_may_start_it() -> None:
    assert UPGRADE_TO_PRO.target is PlanTier.PRO
    UPGRADE_TO_PRO.ensure_allowed_from(PlanTier.BASICO)


@pytest.mark.parametrize("current", [PlanTier.PRO, PlanTier.ENTERPRISE])
def test_given_upgrade_when_account_is_already_paid_then_invalid_transition(current: PlanTier) -> None:
    with pytest.raises(InvalidPlanTransitionException) as raised:
        UPGRADE_TO_PRO.ensure_allowed_from(current)

    assert (raised.value.current, raised.value.target) == (current, PlanTier.PRO)


@pytest.mark.parametrize("current", [PlanTier.PRO, PlanTier.ENTERPRISE])
def test_given_downgrade_when_account_is_paid_then_allowed(current: PlanTier) -> None:
    assert DOWNGRADE_TO_BASICO.target is PlanTier.BASICO
    DOWNGRADE_TO_BASICO.ensure_allowed_from(current)


def test_given_downgrade_when_account_is_already_basico_then_invalid_transition() -> None:
    with pytest.raises(InvalidPlanTransitionException):
        DOWNGRADE_TO_BASICO.ensure_allowed_from(PlanTier.BASICO)
