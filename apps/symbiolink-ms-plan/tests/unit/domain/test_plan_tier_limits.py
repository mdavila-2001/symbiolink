import pytest

from plans.domain.exceptions import InvalidQuotaLimitException
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.plan_tier_limits import PlanTierLimits
from plans.domain.models.quota_limit import QuotaLimit


def test_given_valid_positive_limits_when_built_then_fields_are_exact() -> None:
    limits = PlanTierLimits.from_raw(max_profiles=15, max_active_links=50)

    assert limits.max_profiles == QuotaLimit.of(15)
    assert limits.max_active_links == QuotaLimit.of(50)


def test_given_minus_one_active_links_when_built_then_unlimited() -> None:
    limits = PlanTierLimits.from_raw(max_profiles=10, max_active_links=-1)

    assert limits.max_active_links == QuotaLimit.unlimited_quota()


@pytest.mark.parametrize("bad_profiles", [0, -1, -5])
def test_given_non_positive_max_profiles_when_built_then_raises(bad_profiles: int) -> None:
    with pytest.raises(InvalidQuotaLimitException):
        PlanTierLimits.from_raw(max_profiles=bad_profiles, max_active_links=10)


@pytest.mark.parametrize("bad_links", [0, -2, -10])
def test_given_invalid_max_active_links_when_built_then_raises(bad_links: int) -> None:
    with pytest.raises(InvalidQuotaLimitException):
        PlanTierLimits.from_raw(max_profiles=5, max_active_links=bad_links)


def test_given_limits_when_applied_to_entitlements_then_flags_stay_intact() -> None:
    base = Entitlements(
        max_profiles=QuotaLimit.of(10),
        max_active_links=QuotaLimit.unlimited_quota(),
        premium_templates=True,
        remove_branding=True,
        scheduled_links=True,
        advanced_analytics=True,
        max_custom_templates=QuotaLimit.of(1),
    )
    limits = PlanTierLimits.from_raw(max_profiles=12, max_active_links=40)

    updated = limits.apply_to(base)

    assert updated.max_profiles == QuotaLimit.of(12)
    assert updated.max_active_links == QuotaLimit.of(40)
    assert updated.max_custom_templates == QuotaLimit.of(1)
    assert (
        updated.premium_templates,
        updated.remove_branding,
        updated.scheduled_links,
        updated.advanced_analytics,
    ) == (True, True, True, True)


def test_given_custom_templates_override_when_built_then_applies_and_validates() -> None:
    limits = PlanTierLimits.from_raw(max_profiles=10, max_active_links=-1, max_custom_templates=5)
    zero = PlanTierLimits.from_raw(max_profiles=1, max_active_links=5, max_custom_templates=0)

    assert limits.max_custom_templates == QuotaLimit.of(5)
    assert zero.max_custom_templates == QuotaLimit.of(0)
    with pytest.raises(InvalidQuotaLimitException):
        PlanTierLimits.from_raw(max_profiles=5, max_active_links=10, max_custom_templates=-2)
