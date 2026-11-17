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


def test_given_start_when_monthly_from_then_end_is_thirty_days_later() -> None:
    period = BillingPeriod.monthly_from(START)

    assert period.start == START
    assert period.end == START + timedelta(days=30)
    assert period.is_open_ended is False
