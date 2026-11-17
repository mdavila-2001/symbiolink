from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Final

from plans.domain.exceptions import InvalidBillingPeriodException

# Special Case for "no end date" (NULL current_period_end in the DDL); it is
# never written to the database, the persistence mapper turns it back into NULL.
NO_PERIOD_END: Final[datetime] = datetime.max.replace(tzinfo=UTC)
MONTHLY_PERIOD_DAYS: Final[int] = 30


@dataclass(frozen=True)
class BillingPeriod:
    start: datetime
    end: datetime = NO_PERIOD_END

    def __post_init__(self) -> None:
        if self.end < self.start:
            raise InvalidBillingPeriodException

    @classmethod
    def open_ended_from(cls, start: datetime) -> BillingPeriod:
        return cls(start=start)

    @classmethod
    def monthly_from(cls, start: datetime) -> BillingPeriod:
        return cls(start=start, end=start + timedelta(days=MONTHLY_PERIOD_DAYS))

    @property
    def is_open_ended(self) -> bool:
        return self.end == NO_PERIOD_END
