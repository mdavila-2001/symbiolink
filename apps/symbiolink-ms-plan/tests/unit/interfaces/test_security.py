from uuid import uuid4

import pytest
from django.test import RequestFactory

from plans.interfaces.api.security import (
    ACCOUNT_ID_HEADER,
    UnauthenticatedAccountException,
    authenticate,
)


def test_given_valid_header_when_authenticate_then_account_id() -> None:
    account = uuid4()
    request = RequestFactory().get("/", headers={ACCOUNT_ID_HEADER: str(account)})

    assert authenticate(request).account_id == account


def test_given_lowercase_header_name_when_authenticate_then_still_resolved() -> None:
    account = uuid4()
    request = RequestFactory().get("/", headers={"x-account-id": str(account)})

    assert authenticate(request).account_id == account


@pytest.mark.parametrize("raw", ["", "   ", "not-a-uuid", "12345"])
def test_given_missing_or_invalid_header_when_authenticate_then_unauthenticated(raw: str) -> None:
    request = RequestFactory().get("/", headers={ACCOUNT_ID_HEADER: raw})

    with pytest.raises(UnauthenticatedAccountException):
        authenticate(request)


def test_given_no_header_at_all_when_authenticate_then_unauthenticated() -> None:
    with pytest.raises(UnauthenticatedAccountException):
        authenticate(RequestFactory().get("/"))
