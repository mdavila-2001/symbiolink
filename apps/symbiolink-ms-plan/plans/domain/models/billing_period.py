from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Final

from plans.domain.exceptions import InvalidBillingPeriodException

# Special Case for "no end date" (NULL current_period_end in the DDL); it is
# never written to the database, the persistence mapper turns it back into NULL.
NO_PERIOD_END: Final[datetime] = datetime.max.replace(tzinfo=UTC)
DECEMBER: Final[int] = 12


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
        """One calendar month, whatever its length: 15 Jan -> 15 Feb, 31 Jan -> 28/29 Feb."""
        return cls(start=start, end=add_one_calendar_month(start))

    @property
    def is_open_ended(self) -> bool:
        return self.end == NO_PERIOD_END


def add_one_calendar_month(moment: datetime) -> datetime:
    """Same day and time next month, clamped to that month's last day."""
    year, month = (moment.year + 1, 1) if moment.month == DECEMBER else (moment.year, moment.month + 1)
    last_day = calendar.monthrange(year, month)[1]
    return moment.replace(year=year, month=month, day=min(moment.day, last_day))
