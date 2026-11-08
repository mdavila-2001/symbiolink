import json
from datetime import datetime
from http import HTTPStatus
from uuid import UUID

import pytest

from plans.interfaces.api.problem_details import (
    ProblemCode,
    subscription_not_ready_response,
    to_problem_response,
)

PROBLEM_FIELDS = {"type", "title", "status", "detail", "instance", "code", "timestamp", "traceId"}


def body_of(response: object) -> dict[str, object]:
    content = getattr(response, "content", b"")
    decoded: dict[str, object] = json.loads(content)
    return decoded


@pytest.mark.parametrize(
    ("code", "slug"),
    [
        (ProblemCode.UNAUTHENTICATED, "unauthenticated"),
        (ProblemCode.SUBSCRIPTION_NOT_READY, "subscription-not-ready"),
        (ProblemCode.INVALID_PLAN_TRANSITION, "invalid-plan-transition"),
        (ProblemCode.NOT_FOUND, "resource-not-found"),
        (ProblemCode.INTERNAL_ERROR, "internal-server-error"),
    ],
)
def test_given_problem_code_when_type_uri_then_slug_of_the_title(code: ProblemCode, slug: str) -> None:
    assert code.type_uri == f"https://errors.symbiolink.io/v1/{slug}"


def test_given_code_when_to_problem_response_then_rfc9457_fields_status_and_media_type() -> None:
    response = to_problem_response(ProblemCode.UNAUTHENTICATED, "no header", "/api/v1/plans/me")
    body = body_of(response)

    assert response.status_code == HTTPStatus.UNAUTHORIZED
    assert response["Content-Type"] == "application/problem+json"
    assert set(body) == PROBLEM_FIELDS
    assert body["code"] == "ERR_UNAUTHENTICATED_401"
    assert body["status"] == HTTPStatus.UNAUTHORIZED
    assert body["instance"] == "/api/v1/plans/me"
    assert body["detail"] == "no header"
    datetime.strptime(str(body["timestamp"]), "%Y-%m-%dT%H:%M:%SZ")


def test_given_two_responses_when_built_then_trace_ids_are_distinct_uuids() -> None:
    first = body_of(to_problem_response(ProblemCode.NOT_FOUND, "x", "/a"))
    second = body_of(to_problem_response(ProblemCode.NOT_FOUND, "x", "/a"))

    assert UUID(str(first["traceId"])).version == 4
    assert first["traceId"] != second["traceId"]


def test_given_not_ready_when_response_then_409_with_retry_after_five() -> None:
    response = subscription_not_ready_response("pending", "/api/v1/plans/me")

    assert response.status_code == HTTPStatus.CONFLICT
    assert response["Retry-After"] == "5"
    assert body_of(response)["code"] == "ERR_SUBSCRIPTION_NOT_READY_409"
