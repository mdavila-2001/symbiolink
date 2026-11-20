from datetime import UTC, datetime, timedelta

import pytest

from plans.domain.exceptions import InvalidBillingPeriodException
from plans.domain.models.billing_period import NO_PERIOD_END, BillingPeriod

START = datetime(2026, 11, 1, 12, 0, tzinfo=UTC)


def test_given_start_when_open_ended_from_then_end_is_no_period_end() -> None:
    period = BillingPeriod.open_ended_from(START)

    assert period.end == NO_PERIOD_END
    assert period.is_open_ended is True


def test_given_end_before_start_when_created_then_raises() -> None:
    with pytest.raises(InvalidBillingPeriodException):
        BillingPeriod(start=START, end=START - timedelta(days=1))


def test_given_closed_period_when_is_open_ended_then_false() -> None:
    period = BillingPeriod(start=START, end=START + timedelta(days=30))

    assert period.is_open_ended is False


def test_given_start_when_monthly_from_then_end_is_same_day_next_month() -> None:
    period = BillingPeriod.monthly_from(START)

    assert period.start == START
    assert period.end == datetime(2026, 12, 1, 12, 0, tzinfo=UTC)
    assert period.is_open_ended is False


@pytest.mark.parametrize(
    ("start", "expected_end"),
    [
        (datetime(2026, 1, 15, 9, 30, tzinfo=UTC), datetime(2026, 2, 15, 9, 30, tzinfo=UTC)),
        (datetime(2026, 1, 31, 9, 30, tzinfo=UTC), datetime(2026, 2, 28, 9, 30, tzinfo=UTC)),
        (datetime(2028, 1, 31, 9, 30, tzinfo=UTC), datetime(2028, 2, 29, 9, 30, tzinfo=UTC)),
        (datetime(2026, 3, 31, 9, 30, tzinfo=UTC), datetime(2026, 4, 30, 9, 30, tzinfo=UTC)),
        (datetime(2026, 12, 15, 9, 30, tzinfo=UTC), datetime(2027, 1, 15, 9, 30, tzinfo=UTC)),
    ],
)
def test_given_any_month_length_when_monthly_from_then_one_calendar_month_is_paid(
    start: datetime, expected_end: datetime
) -> None:
    assert BillingPeriod.monthly_from(start).end == expected_end
