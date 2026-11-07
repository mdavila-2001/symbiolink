from __future__ import annotations

from dataclasses import dataclass

from plans.domain.exceptions import InvalidQuotaLimitException


@dataclass(frozen=True)
class QuotaLimit:
    """A numeric cap, or the explicit "no cap" case (NULL limit_value in the DDL)."""

    value: int
    unlimited: bool = False

    def __post_init__(self) -> None:
        if self.value < 0:
            raise InvalidQuotaLimitException(self.value)

    @classmethod
    def of(cls, value: int) -> QuotaLimit:
        return cls(value=value)

    @classmethod
    def unlimited_quota(cls) -> QuotaLimit:
        return cls(value=0, unlimited=True)
