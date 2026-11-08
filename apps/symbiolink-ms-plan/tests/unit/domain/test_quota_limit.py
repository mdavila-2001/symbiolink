import pytest

from plans.domain.exceptions import InvalidQuotaLimitException
from plans.domain.models.quota_limit import QuotaLimit

FIVE = 5


def test_given_negative_value_when_of_then_raises_invalid_quota_limit() -> None:
    with pytest.raises(InvalidQuotaLimitException):
        QuotaLimit.of(-1)


def test_given_unlimited_quota_when_created_then_flag_true_and_value_zero() -> None:
    limit = QuotaLimit.unlimited_quota()

    assert limit.unlimited is True
    assert limit.value == 0


def test_given_value_when_of_then_limited_with_that_value() -> None:
    limit = QuotaLimit.of(FIVE)

    assert limit.unlimited is False
    assert limit.value == FIVE


def test_given_two_equal_limits_when_compared_then_equal() -> None:
    first = QuotaLimit.of(FIVE)
    second = QuotaLimit.of(FIVE)

    assert first == second
    assert first != QuotaLimit.unlimited_quota()
