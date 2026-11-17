"""RFC 9457 problem responses, shaped like the other SymbioLink services."""

from datetime import UTC, datetime
from enum import Enum
from http import HTTPStatus
from typing import Final
from uuid import uuid4

from django.http import HttpRequest, JsonResponse

ERROR_TYPE_BASE: Final[str] = "https://errors.symbiolink.io/v1/"
PROBLEM_MEDIA_TYPE: Final[str] = "application/problem+json"
RETRY_AFTER_HEADER: Final[str] = "Retry-After"
RETRY_AFTER_SECONDS: Final[str] = "5"
TIMESTAMP_FORMAT: Final[str] = "%Y-%m-%dT%H:%M:%SZ"
GENERIC_NOT_FOUND_DETAIL: Final[str] = "No resource matches this path."
GENERIC_SERVER_ERROR_DETAIL: Final[str] = "Unexpected error."
DIRECT_UPGRADE_DISABLED_DETAIL: Final[str] = (
    "Direct plan upgrades are disabled; start a checkout session via ms-payment."
)


class ProblemCode(Enum):
    UNAUTHENTICATED = (HTTPStatus.UNAUTHORIZED, "Unauthenticated", "ERR_UNAUTHENTICATED_401")
    FORBIDDEN = (HTTPStatus.FORBIDDEN, "Forbidden", "ERR_FORBIDDEN_403")
    DIRECT_UPGRADE_DISABLED = (
        HTTPStatus.FORBIDDEN,
        "Direct Upgrade Disabled",
        "ERR_DIRECT_UPGRADE_DISABLED_403",
    )
    SUBSCRIPTION_NOT_READY = (
        HTTPStatus.CONFLICT,
        "Subscription Not Ready",
        "ERR_SUBSCRIPTION_NOT_READY_409",
    )
    INVALID_PLAN_TRANSITION = (
        HTTPStatus.CONFLICT,
        "Invalid Plan Transition",
        "ERR_INVALID_PLAN_TRANSITION_409",
    )
    NOT_FOUND = (HTTPStatus.NOT_FOUND, "Resource Not Found", "ERR_NOT_FOUND_404")
    VALIDATION_ERROR = (
        HTTPStatus.UNPROCESSABLE_ENTITY,
        "Validation Error",
        "ERR_VALIDATION_422",
    )
    INTERNAL_ERROR = (
        HTTPStatus.INTERNAL_SERVER_ERROR,
        "Internal Server Error",
        "ERR_INTERNAL_500",
    )

    def __init__(self, status: HTTPStatus, title: str, code: str) -> None:
        self.status = status
        self.title = title
        self.code = code

    @property
    def type_uri(self) -> str:
        return ERROR_TYPE_BASE + self.title.lower().replace(" ", "-")


def to_problem_response(code: ProblemCode, detail: str, instance: str) -> JsonResponse:
    body = {
        "type": code.type_uri,
        "title": code.title,
        "status": int(code.status),
        "detail": detail,
        "instance": instance,
        "code": code.code,
        "timestamp": datetime.now(UTC).strftime(TIMESTAMP_FORMAT),
        "traceId": str(uuid4()),
    }
    return JsonResponse(body, status=code.status, content_type=PROBLEM_MEDIA_TYPE)


def subscription_not_ready_response(detail: str, instance: str) -> JsonResponse:
    response = to_problem_response(ProblemCode.SUBSCRIPTION_NOT_READY, detail, instance)
    response[RETRY_AFTER_HEADER] = RETRY_AFTER_SECONDS
    return response


def not_found_handler(request: HttpRequest, exception: Exception) -> JsonResponse:
    return to_problem_response(ProblemCode.NOT_FOUND, GENERIC_NOT_FOUND_DETAIL, request.path)


def server_error_handler(request: HttpRequest) -> JsonResponse:
    return to_problem_response(
        ProblemCode.INTERNAL_ERROR, GENERIC_SERVER_ERROR_DETAIL, request.path
    )
