"""RFC 9457 problem responses, shaped like the other SymbioLink services."""

from datetime import UTC, datetime
from enum import Enum
from http import HTTPStatus
from typing import Final
from uuid import uuid4

from django.http import HttpRequest, JsonResponse

ERROR_TYPE_BASE: Final[str] = "https://errors.symbiolink.io/v1/"
PROBLEM_MEDIA_TYPE: Final[str] = "application/problem+json"
TIMESTAMP_FORMAT: Final[str] = "%Y-%m-%dT%H:%M:%SZ"
GENERIC_NOT_FOUND_DETAIL: Final[str] = "No resource matches this path."
GENERIC_SERVER_ERROR_DETAIL: Final[str] = "Unexpected error."


class ProblemCode(Enum):
    UNAUTHENTICATED = (HTTPStatus.UNAUTHORIZED, "Unauthenticated", "ERR_UNAUTHENTICATED_401")
    PAYLOAD_TOO_LARGE = (
        HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
        "Payload Too Large",
        "ERR_PAYLOAD_TOO_LARGE_413",
    )
    IMAGE_REJECTED = (
        HTTPStatus.UNSUPPORTED_MEDIA_TYPE,
        "Image Rejected",
        "ERR_IMAGE_REJECTED_415",
    )
    VALIDATION = (HTTPStatus.UNPROCESSABLE_ENTITY, "Validation Error", "ERR_VALIDATION_422")
    NOT_FOUND = (HTTPStatus.NOT_FOUND, "Resource Not Found", "ERR_NOT_FOUND_404")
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


def not_found_handler(request: HttpRequest, exception: Exception) -> JsonResponse:
    return to_problem_response(ProblemCode.NOT_FOUND, GENERIC_NOT_FOUND_DETAIL, request.path)


def server_error_handler(request: HttpRequest) -> JsonResponse:
    return to_problem_response(
        ProblemCode.INTERNAL_ERROR, GENERIC_SERVER_ERROR_DETAIL, request.path
    )
