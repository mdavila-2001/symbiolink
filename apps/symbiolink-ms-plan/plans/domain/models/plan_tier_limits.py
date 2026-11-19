from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Final

from plans.domain.exceptions import InvalidQuotaLimitException
from plans.domain.models.entitlements import Entitlements
from plans.domain.models.quota_limit import QuotaLimit

MIN_POSITIVE_LIMIT: Final[int] = 1
# The DDL stores limits in INT columns: anything above is rejected (422) instead of failing in the database (500).
MAX_LIMIT: Final[int] = 2_147_483_647
UNLIMITED_RAW_VALUE: Final[int] = -1


@dataclass(frozen=True)
class StrategyDefaultLimits:
    """Special Case when a tier relies purely on strategy default quotas."""


DEFAULT_TIER_LIMITS: Final[StrategyDefaultLimits] = StrategyDefaultLimits()


@dataclass(frozen=True)
class PlanTierLimits:
    """Validated quota boundaries (profiles and active links) for a plan tier."""

    max_profiles: QuotaLimit
    max_active_links: QuotaLimit

    @classmethod
    def from_raw(cls, max_profiles: int, max_active_links: int) -> PlanTierLimits:
        if not MIN_POSITIVE_LIMIT <= max_profiles <= MAX_LIMIT:
            raise InvalidQuotaLimitException(max_profiles)
        return cls(
            max_profiles=QuotaLimit.of(max_profiles),
            max_active_links=_parse_active_links(max_active_links),
        )

    def apply_to(self, entitlements: Entitlements) -> Entitlements:
        return replace(
            entitlements,
            max_profiles=self.max_profiles,
            max_active_links=self.max_active_links,
        )


TierLimitsResult = PlanTierLimits | StrategyDefaultLimits


def _parse_active_links(raw_value: int) -> QuotaLimit:
    if raw_value == UNLIMITED_RAW_VALUE:
        return QuotaLimit.unlimited_quota()
    if MIN_POSITIVE_LIMIT <= raw_value <= MAX_LIMIT:
        return QuotaLimit.of(raw_value)
    raise InvalidQuotaLimitException(raw_value)
