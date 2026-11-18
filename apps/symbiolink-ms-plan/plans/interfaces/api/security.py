"""Identity comes from the API Gateway, never from the request body or query.

The Gateway verifies the JWT, strips any client-supplied X-Account-Id /
X-User-Role and injects the verified ones. ms-plan is only reachable on the
internal network, so it trusts those headers and does not re-validate the token.
"""

from dataclasses import dataclass
from typing import Final
from uuid import UUID

from django.http import HttpRequest

from plans.domain.models.identifiers import AccountId

ACCOUNT_ID_HEADER: Final[str] = "X-Account-Id"
USER_ROLE_HEADER: Final[str] = "X-User-Role"
ADMIN_ROLE: Final[str] = "ROLE_ADMIN"
MISSING_OR_INVALID_DETAIL: Final[str] = f"Header {ACCOUNT_ID_HEADER} is missing or is not a valid UUID."
ADMIN_ROLE_REQUIRED_DETAIL: Final[str] = "Administrator role ROLE_ADMIN is required."


class UnauthenticatedAccountException(Exception):
    def __init__(self) -> None:
        super().__init__(MISSING_OR_INVALID_DETAIL)


class ForbiddenRoleException(Exception):
    def __init__(self) -> None:
        super().__init__(ADMIN_ROLE_REQUIRED_DETAIL)


@dataclass(frozen=True)
class AuthenticatedAccount:
    account_id: AccountId


def authenticate(request: HttpRequest) -> AuthenticatedAccount:
    raw = request.headers.get(ACCOUNT_ID_HEADER, "").strip()
    try:
        return AuthenticatedAccount(AccountId(UUID(raw)))
    except ValueError as exc:
        raise UnauthenticatedAccountException from exc


def authenticate_admin(request: HttpRequest) -> AuthenticatedAccount:
    account = authenticate(request)
    role = request.headers.get(USER_ROLE_HEADER, "").strip()
    if role != ADMIN_ROLE:
        raise ForbiddenRoleException
    return account
